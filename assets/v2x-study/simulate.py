"""Illustrative two-route V2X simulation. Run with Python 3.10+ and matplotlib.

Prints the summary and writes simulation.json and phase-sweep.svg beside this
file. The routing experiment is deterministic and uses only the standard
library. Matplotlib is used solely to render the figure.
"""

import json
from dataclasses import dataclass
from heapq import heappop, heappush
from itertools import count
from pathlib import Path
from statistics import mean
from typing import Callable


PERIOD = 60
SPEED = 10
QUEUE_HEADWAY = 2
DEPARTURE_STEP = 1
ORIGIN = "Origin"
DESTINATION = "Destination"


@dataclass(frozen=True)
class Signal:
    green_start: int
    green_end: int
    queue_vehicles: int

    @property
    def usable_start(self) -> int:
        return self.green_start + self.queue_vehicles * QUEUE_HEADWAY

    def release(self, arrival: float) -> float:
        phase = arrival % PERIOD
        if self.usable_start <= phase < self.green_end:
            return arrival
        return arrival + (self.usable_start - phase) % PERIOD


@dataclass(frozen=True)
class Link:
    source: str
    target: str
    distance: int

    @property
    def running_time(self) -> float:
        return self.distance / SPEED

    def arrival(self, departure: float) -> float:
        signal = SIGNALS.get(self.source)
        release = signal.release(departure) if signal else departure
        return release + self.running_time


ROUTES = {
    "direct": (
        Link(ORIGIN, "D1", 150),
        Link("D1", "D2", 140),
        Link("D2", DESTINATION, 210),
    ),
    "alternate": (
        Link(ORIGIN, "A1", 170),
        Link("A1", "A2", 180),
        Link("A2", DESTINATION, 240),
    ),
}
SIGNALS = {
    "D1": Signal(4, 20, 3),
    "D2": Signal(27, 43, 3),
    "A1": Signal(15, 44, 2),
    "A2": Signal(32, 60, 2),
}
NETWORK = {
    node: tuple(link for route in ROUTES.values() for link in route if link.source == node)
    for node in (ORIGIN, *SIGNALS)
}


def shortest_path(start: float, advance: Callable[[float, Link], float]) -> tuple[Link, ...]:
    """Dijkstra search with cumulative distance or absolute arrival time as its label."""
    order = count()
    queue = [(start, 0, next(order), ORIGIN, ())]
    best = {ORIGIN: (start, 0)}
    while queue:
        cost, distance, _, node, path = heappop(queue)
        if (cost, distance) != best[node]:
            continue
        if node == DESTINATION:
            return path
        for link in NETWORK.get(node, ()):
            label = (advance(cost, link), distance + link.distance)
            if label < best.get(link.target, (float("inf"), float("inf"))):
                best[link.target] = label
                heappush(queue, (*label, next(order), link.target, (*path, link)))
    raise RuntimeError("Destination is unreachable")


def evaluate(path: tuple[Link, ...], start: int) -> dict:
    time = start
    waiting = 0.0
    legs = []
    for link in path:
        signal = SIGNALS.get(link.source)
        release = signal.release(time) if signal else time
        next_time = release + link.running_time
        wait = release - time
        legs.append({
            "from": link.source,
            "to": link.target,
            "arriveAtNodeSeconds": time,
            "leaveNodeSeconds": release,
            "arriveAtNextNodeSeconds": next_time,
            "waitSeconds": wait,
        })
        waiting += wait
        time = next_time
    return {
        "routeId": next(route_id for route_id, route in ROUTES.items() if route == path),
        "travelSeconds": time - start,
        "waitSeconds": waiting,
        "legs": legs,
    }


def run() -> dict:
    baseline_path = shortest_path(0, lambda distance, link: distance + link.distance)
    assert baseline_path == ROUTES["direct"]
    for signal in SIGNALS.values():
        assert 0 <= signal.green_start <= signal.usable_start < signal.green_end <= PERIOD
    for links in NETWORK.values():
        for link in links:
            arrivals = [link.arrival(t / 2) for t in range(4 * PERIOD + 1)]
            assert all(previous <= following for previous, following in zip(arrivals, arrivals[1:]))

    trials = []
    samples = []
    for start in range(0, PERIOD, DEPARTURE_STEP):
        aware_path = shortest_path(start, lambda time, link: link.arrival(time))
        baseline = evaluate(baseline_path, start)
        aware = evaluate(aware_path, start)
        candidates = [evaluate(route, start) for route in ROUTES.values()]
        assert aware["travelSeconds"] == min(candidate["travelSeconds"] for candidate in candidates)
        assert aware["travelSeconds"] <= baseline["travelSeconds"]
        for result in candidates:
            running_time = sum(link.running_time for link in ROUTES[result["routeId"]])
            assert result["travelSeconds"] == result["waitSeconds"] + running_time
            for leg in result["legs"]:
                signal = SIGNALS.get(leg["from"])
                if signal:
                    phase = leg["leaveNodeSeconds"] % PERIOD
                    assert signal.usable_start <= phase < signal.green_end
        trials.append({
            "departureOffsetSeconds": start,
            "baselineSeconds": baseline["travelSeconds"],
            "v2xSeconds": aware["travelSeconds"],
            "baselineWaitSeconds": baseline["waitSeconds"],
            "v2xWaitSeconds": aware["waitSeconds"],
            "v2xRoute": aware["routeId"],
        })
        if start in (0, 15):
            samples.append({"departureOffsetSeconds": start, "baseline": baseline, "v2x": aware})

    baseline_mean = mean(row["baselineSeconds"] for row in trials)
    aware_mean = mean(row["v2xSeconds"] for row in trials)
    savings = baseline_mean - aware_mean
    return {
        "model": {
            "cycleSeconds": PERIOD,
            "departureStepSeconds": DEPARTURE_STEP,
            "speedMetersPerSecond": SPEED,
            "queueHeadwaySeconds": QUEUE_HEADWAY,
            "routeObjective": "Earliest arrival using perfect knowledge of scheduled signal phases and modeled queues",
            "baselineObjective": "Shortest distance, with the same signal and queue delays applied after route selection",
            "assumptions": [
                "One vehicle departs at every integer phase offset of one common 60 s signal cycle. Each departure is an independent trial.",
                "Both planners drive at 10 m/s and are subject to identical signal and queue constraints.",
                "A fixed standing queue is served at 2 s per vehicle from the start of every green. The modeled ego release window starts after that block and ends before red.",
                "SPaT is assumed to be known exactly. The model omits communications delay, changing traffic, lane changes, acceleration and energy. The geometry and timings are synthetic.",
            ],
            "routes": [
                {
                    "id": route_id,
                    "label": f"{route_id.title()} route",
                    "nodes": [route[0].source, *(link.target for link in route)],
                    "linkDistancesMeters": [link.distance for link in route],
                    "distanceMeters": sum(link.distance for link in route),
                    "freeFlowSeconds": sum(link.running_time for link in route),
                }
                for route_id, route in ROUTES.items()
            ],
            "signals": [
                {
                    "node": node,
                    "greenStartSeconds": signal.green_start,
                    "greenEndSeconds": signal.green_end,
                    "standingQueueVehicles": signal.queue_vehicles,
                    "usableStartSeconds": signal.usable_start,
                }
                for node, signal in SIGNALS.items()
            ],
        },
        "summary": {
            "trialCount": len(trials),
            "baselineMeanSeconds": baseline_mean,
            "v2xMeanSeconds": aware_mean,
            "savingsSeconds": savings,
            "savingsPercent": round(100 * savings / baseline_mean, 2),
            "baselineMeanWaitSeconds": mean(row["baselineWaitSeconds"] for row in trials),
            "v2xMeanWaitSeconds": mean(row["v2xWaitSeconds"] for row in trials),
            "bestSavingsSeconds": max(row["baselineSeconds"] - row["v2xSeconds"] for row in trials),
            "improvedTrials": sum(row["v2xSeconds"] < row["baselineSeconds"] for row in trials),
            "unchangedTrials": sum(row["v2xSeconds"] == row["baselineSeconds"] for row in trials),
            "alternateRouteTrials": sum(row["v2xRoute"] == "alternate" for row in trials),
        },
        "samples": samples,
        "trials": trials,
    }


def plot_sweep(result: dict, output_path: Path) -> None:
    from matplotlib import pyplot as plt

    ink, muted, grid = "#f1ebe1", "#c5baaa", "#574d40"
    distance_color, aware_color = "#edaf74", "#8dc9dc"
    plt.rcParams.update({"svg.hashsalt": "v2x-sweep", "svg.fonttype": "none", "font.family": "DejaVu Sans"})
    offsets = [row["departureOffsetSeconds"] for row in result["trials"]]
    distance = [row["baselineSeconds"] for row in result["trials"]]
    aware = [row["v2xSeconds"] for row in result["trials"]]
    summary = result["summary"]

    figure, axis = plt.subplots(figsize=(9.8, 4.8), facecolor="#27241f")
    figure.subplots_adjust(left=.1, right=.961, bottom=.15, top=.72)
    figure.text(.10, .91, "Trip duration by departure phase", fontsize=26, weight="bold", color=ink)
    figure.text(.10, .82, f"Synthetic two-route corridor · {summary['trialCount']} trials across one signal cycle", fontsize=13.5, color=muted)

    axis.set_facecolor("#27241f")
    axis.grid(axis="both", color=grid, linewidth=.7, alpha=.7, zorder=0)
    axis.set_axisbelow(True)
    axis.bar(offsets, [b - a for a, b in zip(aware, distance)], width=DEPARTURE_STEP,
             bottom=aware, align="edge", color=aware_color, alpha=.16, linewidth=0)
    aware_line, = axis.step(offsets, aware, where="post", color=aware_color, linewidth=2.8, label="Signal-aware")
    distance_line, = axis.step(offsets, distance, where="post", color=distance_color, linewidth=1.6,
                               linestyle=(0, (5, 4)), label="Distance-only")

    axis.set_xlim(0, 59)
    axis.set_ylim(45, 115)
    axis.set_xticks([0, 10, 20, 30, 40, 50, 59])
    axis.set_yticks([50, 65, 80, 95, 110])
    axis.tick_params(axis="both", labelsize=13, colors=muted, length=0, pad=8)
    axis.set_xlabel("Departure offset within the signal cycle (s)", color=ink, fontsize=13.5, labelpad=11)
    axis.set_ylabel("Trip duration (s)", color=ink, fontsize=13.5, labelpad=10)
    axis.spines[["top", "right"]].set_visible(False)
    axis.spines[["left", "bottom"]].set_color(grid)
    legend = axis.legend(handles=[distance_line, aware_line], loc="upper right", fontsize=12.5,
                         facecolor="#27241f", edgecolor=grid, labelcolor=ink, framealpha=1)
    legend.set_zorder(4)
    figure.savefig(output_path, format="svg", facecolor=figure.get_facecolor(), metadata={
        "Title": "Trip duration by departure phase",
        "Description": (
            f"Distance-only and signal-aware routes compared for {summary['trialCount']} independent departure offsets. "
            f"Their mean travel times are {summary['baselineMeanSeconds']:.1f} and {summary['v2xMeanSeconds']:.1f} seconds respectively."
        ),
        "Date": None,
    })
    plt.close(figure)


if __name__ == "__main__":
    directory = Path(__file__).resolve().parent
    results = run()
    (directory / "simulation.json").write_text(json.dumps(results, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    plot_sweep(results, directory / "phase-sweep.svg")
    print(json.dumps(results["summary"], indent=2))
