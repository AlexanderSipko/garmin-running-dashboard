"""Confirmed milestones and short-term running targets for a single account."""

from datetime import date

from pydantic import BaseModel, Field, model_validator

MILESTONES_LIMIT = 4800


class RunningTarget(BaseModel):
    start_date: date
    end_date: date
    weekly_min_km: float = Field(ge=0.1, le=500)
    weekly_max_km: float = Field(ge=0.1, le=500)
    long_min_km: float = Field(ge=0.1, le=200)
    long_max_km: float = Field(ge=0.1, le=200)

    @model_validator(mode="after")
    def validate_ranges(self):
        if self.start_date > self.end_date:
            raise ValueError("Начало ориентира должно быть не позже окончания.")
        if self.weekly_min_km > self.weekly_max_km or self.long_min_km > self.long_max_km:
            raise ValueError("Минимум не может быть больше максимума.")
        if self.long_max_km > self.weekly_max_km:
            raise ValueError("Длительная не может превышать недельный объём.")
        return self


def milestones_state(store: dict) -> dict:
    return {
        "markdown": "", "revision": 0, "updated_at": None, "target": None,
        **(store.get("runner_milestones") or {}),
    }
