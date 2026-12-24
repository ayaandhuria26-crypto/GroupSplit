# The two answer keys

Experiment 1 checks the measured shares against two answer keys. Both say what percent of a project is really whose, and both add up to 100.

| | Question | Where it comes from |
|---|---|---|
| **Value key** (the main one) | What is each person's finished work worth? | 2 or 3 outside raters |
| **Effort key** | How long did each person work? | The minutes in the scenario files |

They can disagree, and that is the reason for having both: somebody can spend three hours on thirty words. The value key decides who is truly below the fair range. Task sizes (Simple, Moderate, Complex) are in neither key, because one of the five signals is made from them.

## Getting the value key

Run the commands in the project folder.

1. **Lock the scenarios first.** A sheet only fits the projects it was made for.
2. **Make the sheet:** `.venv/Scripts/python.exe -m experiment.keys sheet`
   This writes two files into this folder. `sheet.csv` is for the raters. `codes.csv` says who "project 7, person 2" really is, and is only for you.
3. **Give every rater** the sheet, the rubric, and what each person finished, marked with the numbers from `codes.csv`. For writing that is the text itself. For other work it is what `made` says in the scenario file. All raters get the same.
4. **Save what comes back** in this folder as `R1.csv`, `R2.csv` and `R3.csv`. Never write down a rater's name, because this folder goes to GitHub.
5. **Put it together:** `.venv/Scripts/python.exe -m experiment.keys collect`
   If something is missing or can't be right, it tells you what and changes nothing. Otherwise it writes `value.csv`:

   ```
   scenario,rater,member,score
   01-even-group,R1,A,8
   01-even-group,R1,B,7.5
   ```

After that `experiment.compare` shows the errors against both keys. Before that, only against the effort key.

## What to write to the raters

> Thank you for helping with my research. You will get some small group projects and a scoring sheet.
>
> For every project you see what each person finished. Give each person **one score for all of it together**, using the rubric. Think of how much it is and how good it is.
>
> - If one person's work is worth twice as much as another person's in the same project, give twice as many points.
> - 0 means the person finished nothing. There is no highest score, and 7.5 is fine too.
> - Only compare people inside one project. Different projects have nothing to do with each other.
> - Fill in every line, also when you are not sure. Please don't change the first two columns.
> - Please don't talk about your scores with anyone until all raters are done.

## What the raters must not see

- anything else in the `experiment` folder, above all the scenarios and `codes.csv`
- who was planned to do much or little, and how many minutes anybody worked
- how the text came about (who pasted, who came last, who changed whose words)
- the shares, flags or reports of the site
- the scores of another rater

Don't give hints either, like "wait until you see project 7".

## From scores to percent

Every rater uses the scale in their own way. So each rater's scores for a project become percent first, and then the average is taken. That way a rater who gives high numbers doesn't count more.

| | A | B | C | D |
|---|---|---|---|---|
| Rater 1 gives | 2 | 2 | 2 | 4 |
| in percent | 20 | 20 | 20 | 40 |
| Rater 2 gives | 10 | 30 | 30 | 30 |
| in percent | 10 | 30 | 30 | 30 |
| **Value key** | **15** | **25** | **25** | **35** |
