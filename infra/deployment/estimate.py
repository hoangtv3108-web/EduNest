"""Offline, pre-tax AWS monthly and annual estimates in USD."""
import argparse
from decimal import Decimal, ROUND_HALF_UP


D = Decimal


def amount(value):
    number = D(value)
    if not number.is_finite() or number < 0:
        raise argparse.ArgumentTypeError("A finite nonnegative number is required")
    return number


def money(value):
    return f"{value.quantize(D('.01'), rounding=ROUND_HALF_UP):.2f}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ec2-transfer-allowance", type=amount, default=D(100))
    parser.add_argument("--ec2-egress-rate", type=amount, help="Verified regional USD/GB when free allowance is exceeded")
    parser.add_argument("--vat", type=amount, default=D(0), help="Applicable VAT percentage")
    args = parser.parse_args()
    print("users,option,server,extra_disk,ipv4,snapshot,egress,monitoring,monthly,annual")
    for users, disk, snapshot, transfer in [(100, 40, 5, 5), (1000, 60, 10, 30), (10000, 100, 20, 80)]:
        large = users == 10000
        candidates = [
            ("Lightsail 4 GB", D(24), D(max(0, disk - 80)) * D(".10"), D(0), D(0)),
            ("Lightsail 8 GB", D(44), D(0), D(0), D(0)),
        ]
        for family, hourly in [
            ("t3a", D(".0944") if large else D(".0472")),
            ("t4g", D(".0848") if large else D(".0424")),
        ]:
            extra = max(D(0), D(transfer) - args.ec2_transfer_allowance)
            egress = None if extra and args.ec2_egress_rate is None else extra * (args.ec2_egress_rate or D(0))
            suffix = "large" if large else "medium"
            candidates.append((f"EC2 {family}.{suffix}", hourly * 730, D(disk) * D(".096"),
                               D(".005") * 730, egress))
        for name, server, disk_charge, ipv4, egress in candidates:
            snap = D(snapshot) * D(".05")
            monitoring = D(0)
            fees = (server, disk_charge, ipv4, snap)
            parts = ",".join(map(money, fees))
            if egress is None:
                print(f"{users},{name},{parts},quote-needed,0.00,quote-needed,quote-needed")
            else:
                monthly = (sum(fees) + egress + monitoring) * (1 + args.vat / 100)
                print(f"{users},{name},{parts},{money(egress)},{money(monitoring)},{money(monthly)},{money(monthly * 12)}")


if __name__ == "__main__":
    main()
