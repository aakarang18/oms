"""
SMS service — stubbed out. All SMS is a no-op (logged to console only).
Real SMS delivery is handled via email OTP instead.
"""


def send_otp(mobile: str, otp: str) -> bool:
    print(f"[SMS DISABLED] OTP for {mobile}: {otp}")
    return False


def send_sms(mobile: str, message: str) -> bool:
    print(f"[SMS DISABLED] To {mobile}: {message}")
    return False
