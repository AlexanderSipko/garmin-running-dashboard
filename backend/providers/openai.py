"""OpenAI Responses adapter for the consultant's existing tool interface."""

import json
from time import monotonic

import httpx

from coach_usage import TokenUsage
from coach_presets import DEFAULT_OPENAI_PRESET, normalize_coach_preset


OPENAI_PRESETS = {
    "openai-light": ("gpt-6.2-sol", "low"),
    "openai-luna": ("gpt-6-luna", "low"),
}


class OpenAIError(RuntimeError):
    def __init__(self, status_code=None, error_code=None, parameter=None):
        super().__init__("OpenAI request failed")
        self.status_code = status_code
        self.error_code = error_code
        self.parameter = parameter


class OpenAIClient:
    def __init__(self, key: str, preset: str = DEFAULT_OPENAI_PRESET):
        self.model, self.reasoning_effort = OPENAI_PRESETS[normalize_coach_preset(preset)]
        self.key = key
        self.usage = TokenUsage()
        self.configured = bool(key)
        self.session_enabled = False
        self.previous_response_id = None
        self.response_id = None
        self.used_previous_response = False

    def _request(self, client, method, path, **kwargs):
        try:
            response = client.request(method, f"https://api.openai.com/v1/{path}", **kwargs)
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as exc:
            try:
                error = exc.response.json().get("error") or {}
                code, parameter = error.get("code"), error.get("param")
            except (ValueError, AttributeError):
                code, parameter = None, None
            raise OpenAIError(exc.response.status_code, code, parameter) from None
        except (httpx.HTTPError, ValueError):
            raise OpenAIError() from None

    def check_credentials(self):
        with httpx.Client(headers={"Authorization": f"Bearer {self.key}"}, timeout=10) as client:
            self._request(client, "GET", f"models/{self.model}")

    def complete(self, messages, max_tokens, temperature):
        return self.complete_with_tools(messages, max_tokens, temperature, None)

    def complete_with_tools(self, messages, max_tokens, temperature, tools):
        functions = tools.discover() if tools else []
        allowed = {tool["name"] for tool in functions}
        previous_id = self.previous_response_id if self.session_enabled else None
        items = [*messages[:2], messages[-1]] if previous_id else list(messages)
        deadline = monotonic() + 49
        finishing = False
        with httpx.Client(headers={"Authorization": f"Bearer {self.key}"}) as client:
            for turn in range(4):
                remaining = deadline - monotonic()
                if remaining <= 0:
                    raise OpenAIError()
                body = {
                    "model": self.model, "reasoning": {"effort": self.reasoning_effort},
                    "input": items, "store": self.session_enabled, "include": ["reasoning.encrypted_content"],
                    "max_output_tokens": max(4096, max_tokens * 8) if finishing else max(3072, max_tokens * 6),
                }
                if functions and turn < 3 and not finishing:
                    body["tools"] = [{"type": "function", **tool, "strict": False} for tool in functions]
                    body["parallel_tool_calls"] = False
                if previous_id:
                    body["previous_response_id"] = previous_id
                try:
                    result = self._request(client, "POST", "responses", json=body, timeout=min(remaining, 45))
                except OpenAIError as error:
                    invalid_previous = error.status_code == 404 or (
                        error.status_code == 400 and (
                            error.parameter == "previous_response_id"
                            or error.error_code == "previous_response_not_found"
                        )
                    )
                    if not previous_id or turn != 0 or not invalid_previous:
                        raise
                    previous_id = None
                    items = list(messages)
                    body.pop("previous_response_id")
                    body["input"] = items
                    remaining = deadline - monotonic()
                    if remaining <= 0:
                        raise
                    result = self._request(client, "POST", "responses", json=body, timeout=min(remaining, 45))
                output = result.get("output") or []
                self.usage.record(result.get("usage") or {}, input_key="input_tokens", output_key="output_tokens")
                calls = [item for item in output if item.get("type") == "function_call"]
                if not calls:
                    answer = "\n".join(
                        part["text"] for item in output if item.get("type") == "message"
                        for part in item.get("content", []) if part.get("type") == "output_text"
                    )
                    incomplete = result.get("status") == "incomplete"
                    if (incomplete or not any(char.isalpha() for char in answer)) and not finishing and turn < 3 and deadline - monotonic() >= 10:
                        finishing = True
                        items.append({"role": "user", "content": "Заверши ответ коротким связным текстом на русском. Используй уже полученные данные и явно отметь пробелы."})
                        continue
                    if self.session_enabled and not incomplete and any(char.isalpha() for char in answer):
                        self.response_id = result.get("id")
                        self.used_previous_response = bool(previous_id)
                    finish_reason = "length" if incomplete else "stop"
                    return {"choices": [{"message": {"content": answer}, "finish_reason": finish_reason}]}
                items.extend(output)
                for call in calls:
                    value = {"error": "Инструмент недоступен."}
                    if call.get("name") in allowed:
                        try:
                            arguments = json.loads(call["arguments"])
                            if isinstance(arguments, dict):
                                value = tools.call(call["name"], arguments)
                        except Exception:
                            pass
                    items.append({"type": "function_call_output", "call_id": call["call_id"],
                                  "output": json.dumps(value, ensure_ascii=False)})
        raise OpenAIError()
