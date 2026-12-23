points = {"Simple" : 1, "Moderate" : 2, "Complex" : 3}
#this function assigns each tasks their own weights.


def AutoSplit(tasks, members):
    if not members:
        raise ValueError("There are no members to split the tasks among.")
    #response if there are no members to split with.
    load = {member : 0 for member in members}
    count = {member : 0 for member in members}
    owners = {}
# gives the total points(load)and tasks each person has.

    biggest_first = sorted(tasks, key=lambda task: points[task["complexity"]], reverse=True)
# this will sort all the tasks from greatest to least based on assigned weights.

    for task in biggest_first:
# order for each task 
        person = min(load, key=lambda member: (load[member], count[member]))
        owners[task["task_id"]] = person
        load[person] += points[task["complexity"]]
        count[person] += 1
# compares load, assigns tasks, provides who recieved new task, new points/task count
    return owners