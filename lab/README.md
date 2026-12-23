# Lab: watch Tabu Search seat an exam hall

[`index.html`](index.html) is an interactive page. It runs Tabu Search on the same problem, written in JavaScript so it runs in a browser. It needs no install and no internet: download the file and open it in Chrome, Edge, Firefox or Safari. Without internet the font falls back to a system font; nothing else changes.

The lab and the [Python code](../code) are separate programs on purpose. The lab is for seeing what happens; the code is for reading and running.

## What's on the page

| Area | What it does |
|---|---|
| **Hall** | One desk per seat, colored by major. Red lines join same-major neighbours. The board and the proctor are at the top. |
| **Run / Step / Restart** | Run the search, take one step at a time, or start over. |
| **Starting layout** | By student ID (the usual way), random or greedy. |
| **Tabu tenure** | How many steps a move stays forbidden (the length of the tabu list). |
| **Animation speed** | Visual only: it doesn't change the result. |
| **Rules** | Turn rules on or off: same major side by side (hard), flagged students in front (hard), same major two seats away (soft), more risk far from the proctor. |
| **Click a desk** | Shows that student and exactly which rules their seat breaks. |
| **Risk heatmap** | Colors each seat from green to red by how much it costs. |
| **Live tab** | Cost over time, with purple ticks for "shakes" (diversification) and green ticks for aspiration moves, plus a strip of the last 200 moves (green better, red worse, grey no change). |
| **Results tab** | Each rule before vs now, how often students sit next to their own major, and a comparison of random, by-ID, greedy and Tabu Search seating. |
| **Experiments tab** | A tenure sweep and a difficulty curve, each run with one button. |

## Exercises

Try these in class or at home. Each takes a few minutes.

1. **The baseline.** Choose *Starting layout: By student ID* and press Restart. How many hard violations are there? Why does seating by student ID put so many classmates side by side?
2. **One step at a time.** Press *Step* ten times and watch the cost. Does it go down at every step? Find a step where it goes **up**, and explain why Tabu Search allows that.
3. **Almost no memory.** Set *Tabu tenure* to 1, so a move is forbidden for only a step or two. Run it and count the steps to zero hard violations. Now try 12. What changed?
4. **Too much memory.** Set *Tabu tenure* to its maximum, 60. Is the search faster or slower? Use the **Experiments → Tenure sweep** to check your guess.
5. **Spot the shake.** Run until the cost line goes flat. Wait for a purple tick on the chart. What happens to the cost right after it?
6. **An impossible class.** Raise *Largest major* above about 31% and press *New class*. Can the search still reach zero? Run **Experiments → Difficulty curve** to see where it becomes impossible, and explain why: think about how many seats a major can use without any two touching.
7. **Your own rule.** Turn off *Same major two seats away*. How does the final layout change? Which rule would you add for a real exam?
