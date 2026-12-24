balanced = {"content" : 35, "tasks" : 30, "peer" : 20, "activity" : 10, "communication" : 5}

def combine(signals, members, weights=balanced):
    used = [name for name in weights if signals[name] is not None]

    total = sum(weights[name] for name in used)
    if total == 0:
        return None
    shares = {}
    for member in members:
        points = sum(signals[name][member] * weights[name] for name in used)
        shares[member] = points / total
    return shares

def fair_range(members):
    fair = 100 / len(members)
    return 0.7 * fair, 1.3 * fair

def suggest_deductions(shares, members, most=50):
    low, high = fair_range(members)
    deductions = {}
    for member in members:
        below = (low - shares[member]) / low
        amount = round(below * most)
        if amount > 0:
            deductions[member] = amount
    return deductions
