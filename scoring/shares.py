def to_shares(amounts, members):
    """Turn each member's amount into a percent of the group's total.

    Returns None if nobody has anything yet, so a signal with no data
    can be left out instead of giving everyone 0%.
    """
    total = sum(amounts.get(member, 0) for member in members)
    if total == 0:
        return None

    return {member: amounts.get(member, 0) / total * 100 for member in members}
