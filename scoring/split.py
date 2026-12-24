from scoring.autosplit import AutoSplit, points


def split_open_tasks(tasks, members):
    """Give out the tasks nobody has taken, to the people who have less than an even share."""
    load = {member: 0 for member in members}
    total = 0
    for task in tasks:
        total += points[task["complexity"]]
        if task["owner"] in load:
            load[task["owner"]] += points[task["complexity"]]

    open_tasks = [task for task in tasks if task["owner"] is None]
    if not open_tasks:
        return {}

    room = [member for member in members if load[member] < total / len(members)]
    return AutoSplit(open_tasks, sorted(room, key=load.get))
