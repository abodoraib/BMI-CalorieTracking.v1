"""Core health calculation utilities."""

from decimal import Decimal, ROUND_HALF_UP


# ------------------------------------------------------------------
# 1. BMI helpers
# ------------------------------------------------------------------

def compute_bmi(weight_kg: float, height_cm: float) -> dict:
    """Return BMI score (rounded to 1 decimal) and classification.

    Formula:  BMI = weight(kg) / (height(m))^2
    """
    if height_cm <= 0 or weight_kg <= 0:
        return {"bmi_score": 0.0, "bmi_class": "unknown"}

    height_m = height_cm / 100.0
    bmi = weight_kg / (height_m ** 2)
    bmi = float(Decimal(str(bmi)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))

    if bmi < 16.0:
        cls = "Severely Underweight"
    elif bmi < 18.5:
        cls = "Underweight"
    elif bmi < 25.0:
        cls = "Normal"
    elif bmi < 30.0:
        cls = "Overweight"
    elif bmi < 35.0:
        cls = "Obese Class I"
    elif bmi < 40.0:
        cls = "Obese Class II"
    else:
        cls = "Obese Class III"

    return {"bmi_score": bmi, "bmi_class": cls}


# ------------------------------------------------------------------
# 2. Mifflin-St Jeor calorie-target helper
# ------------------------------------------------------------------

_ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.2,
    "lightly_active": 1.375,
    "light": 1.375,
    "light_active": 1.375,
    "moderately_active": 1.55,
    "moderate": 1.55,
    "moderate_active": 1.55,
    "very_active": 1.725,
    "active": 1.725,
    "extra_active": 1.9,
    "athlete": 1.9,
}

_DEFAULT_MULTIPLIER = 1.55  # moderately_active


def compute_daily_calorie_target(
    age: int,
    gender: str,
    height_cm: float,
    weight_kg: float,
    activity_level: str | None = None,
) -> float:
    """Return estimated daily calorie needs using Mifflin-St Jeor.

    BMR formulas:
        Men:   10*weight + 6.25*height - 5*age + 5
        Women: 10*weight + 6.25*height - 5*age - 161

    The result is multiplied by an activity-level factor.
    """
    if height_cm <= 0 or weight_kg <= 0 or age is None or age <= 0:
        return 0.0

    activity = (activity_level or "").lower().replace(" ", "_")
    multiplier = _ACTIVITY_MULTIPLIERS.get(activity, _DEFAULT_MULTIPLIER)

    # BMR
    if gender and gender.lower() == "male":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    elif gender and gender.lower() == "female":
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age - 161
    else:
        # Default to male BMR when gender is unknown
        bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + 5

    daily_cal = bmr * multiplier
    return float(Decimal(str(daily_cal)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
