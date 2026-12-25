from scoring.autosplit import AutoSplit, points


def split_open_tasks(tasks, members):
    """Give out the tasks nobody has taken: the biggest first, each to whoever has the fewest points by then.

    AutoSplit starts everyone at zero, but here people may already have tasks. So it gets
    one task at a time, and only the members with the fewest points to choose from.
    """
    load = {member: 0 for member in members}
    for task in tasks:
        if task["owner"] in load:
            load[task["owner"]] += points[task["complexity"]]

    owners = {}
    open_tasks = [task for task in tasks if task["owner"] is None]
    for task in sorted(open_tasks, key=lambda task: points[task["complexity"]], reverse=True):
        fewest = [member for member in members if load[member] == min(load.values())]
        person = AutoSplit([task], fewest)[task["task_id"]]
        owners[task["task_id"]] = person
        load[person] += points[task["complexity"]]
    return owners
