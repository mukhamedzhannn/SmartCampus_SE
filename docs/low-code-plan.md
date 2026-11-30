# Low-Code Implementation Plan — Smart Campus Room Availability Checker

**Target platform:** Appsmith (open-source, self-hostable low-code builder)
**Source of truth:** The existing code-based prototype in this repository (`src/lib/availability.ts`, AC1–AC6). This plan replicates the same feature and rules in Appsmith using fictional data only.
**Date prepared:** 2026-11-30

---

## 1. Platform Rationale

Appsmith is chosen because:

- It supports inline JavaScript expressions in widget properties, which maps closely to the existing pure-function rule logic.
- It has a built-in table widget for data display and JS object blocks for reusable functions.
- It runs self-hosted or in Appsmith Cloud, keeping data fictional and local.
- No server-side code is required for this prototype — all logic runs in the browser via Appsmith's client-side JS engine.

**Alternative platforms considered:** Power Apps (Canvas apps with Power Fx formulas — viable but requires a Microsoft 365 license and uses a different formula language), Budibase (viable but has weaker inline-JS support for multi-condition rule evaluation).

---

## 2. UI Controls

| UI element | Appsmith widget | Purpose | Maps to code prototype |
|------------|----------------|---------|------------------------|
| Room selector | `Select` widget (dropdown) | Choose a room from the fictional catalog | RoomCard selection in `src/App.tsx` |
| Start time input | `TimePicker` widget | Enter candidate start time | Start time input in `AvailabilityForm.tsx` |
| End time input | `TimePicker` widget | Enter candidate end time | End time input in `AvailabilityForm.tsx` |
| Decision badge | `Text` widget with conditional styling | Show Available / Unavailable | `DecisionBadge.tsx` |
| Reason list | `Text` widget (multiline) | Show human-readable violation reasons | Reason list in `AvailabilityForm.tsx` |
| Capacity filter | `Input` widget (number) | Filter rooms by minimum capacity | `FilterControls.tsx` |
| Equipment filter | `CheckboxGroup` widget | Filter rooms by required equipment | `FilterControls.tsx` |
| Room list | `Table` widget | Show filtered rooms with status and bookings | RoomCard grid in `App.tsx` |
| Timeline | `Container` with positioned `Text` blocks | Visual day timeline (simplified — see limitations) | `Timeline.tsx` |
| Explanation toggle | `Checkbox` widget | Opt-in explanation panel | Explanation checkbox in `AvailabilityForm.tsx` |
| Explanation output | `Text` widget | Two-sentence mock summary | Explanation panel in `AvailabilityForm.tsx` |

---

## 3. Sample Dataset

All data is fictional. In Appsmith, this is stored as a JS object (Appsmith "JS Object") rather than a database table, since the prototype has no persistence requirement.

### Rooms array

```javascript
const rooms = [
  { id: "r-a", name: "Alpha Lab", building: "Engineering Block", capacity: 10, status: "Active", equipment: ["Projector", "Whiteboard"] },
  { id: "r-b", name: "Beta Hall", building: "Science Wing", capacity: 30, status: "Active", equipment: ["Projector", "Audio System", "Microphone"] },
  { id: "r-c", name: "Gamma Pod", building: "Library Annex", capacity: 4, status: "Blocked", equipment: ["TV Screen"] },
  { id: "r-d", name: "Delta Studio", building: "Arts Center", capacity: 15, status: "Active", equipment: ["Whiteboard", "PC"] },
];
```

### Bookings array

```javascript
const bookings = [
  { id: "b-1", roomId: "r-a", title: "Intro to Algorithms (Lecture)", start: 600, end: 660 },
  { id: "b-2", roomId: "r-a", title: "Faculty Sync Meeting", start: 660, end: 720 },
  { id: "b-3", roomId: "r-a", title: "Robotics Workshop", start: 900, end: 1020 },
  { id: "b-4", roomId: "r-d", title: "Study Group — Physics", start: 720, end: 780 },
  { id: "b-5", roomId: "r-b", title: "Department Seminar", start: 660, end: 780 },
];
```

### Constants

```javascript
const MOCK_NOW_MIN = 570; // 09:30
const DAY_END = 1440;    // 24:00 in minutes
```

---

## 4. Expressions / Rules

All rules are implemented as a single Appsmith JS Object function that mirrors `checkAvailability` in `src/lib/availability.ts`. The function is pure: it receives inputs as arguments and returns a result object. It does not mutate the rooms or bookings arrays.

### JS Object: `checkAvailability`

```javascript
export default {
  checkAvailability(roomId, start, end, rooms, bookings, nowMin) {
    const reasons = [];
    const reasonKeys = [];
    const room = rooms.find((r) => r.id === roomId);

    // AC1: valid interval and future start
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > 1440 || start >= end) {
      reasons.push("Interval is invalid — must have start before end within 00:00–24:00.");
      reasonKeys.push("invalid_interval");
    }
    if (Number.isFinite(start) && start <= nowMin) {
      reasons.push(`Start time must be after current time (${this.minutesToTime(nowMin)}.`);
      reasonKeys.push("past_start");
    }

    // AC2: max 120 minutes
    if (Number.isFinite(start) && Number.isFinite(end) && end - start > 120) {
      reasons.push("Booking exceeds the 120-minute maximum duration.");
      reasonKeys.push("too_long");
    }

    // AC3: blocked room
    if (room && room.status === "Blocked") {
      reasons.push(`${room.name} is currently marked as Blocked and cannot be booked.`);
      reasonKeys.push("blocked");
    }

    // AC4: overlap (touch points allowed)
    if (Number.isFinite(start) && Number.isFinite(end)) {
      const overlapping = bookings.filter((b) => b.roomId === roomId && start < b.end && end > b.start);
      if (overlapping.length > 0) {
        const detail = overlapping.map((b) => `${b.title} (${this.minutesToTime(b.start)}–${this.minutesToTime(b.end)})`).join(", ");
        reasons.push(`Overlaps existing booking(s): ${detail}.`);
        reasonKeys.push("overlap");
      }
    }

    const available = reasons.length === 0;
    return { decision: available ? "available" : "unavailable", reasons, reasonKeys };
  },

  timeToMinutes(timeStr) {
    if (!timeStr || !timeStr.includes(":")) return NaN;
    const [h, m] = timeStr.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return NaN;
    return h * 60 + m;
  },

  minutesToTime(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  },
};
```

### Widget binding expressions

**Decision badge text:**

```
{{ appsmith.store.result?.decision === "available" ? "Available" : "Unavailable" }}
```

**Decision badge background color:**

```
{{ appsmith.store.result?.decision === "available" ? "#16a34a" : "#dc2626" }}
```

**Reason list:**

```
{{ appsmith.store.result?.reasons?.join("\n") || "All booking rules passed." }}
```

**Trigger check on input change (Start/End TimePicker onChange):**

```javascript
{{ (function() {
  const start = checkAvailability.timeToMinutes(StartPicker.selectedTime);
  const end = checkAvailability.timeToMinutes(EndPicker.selectedTime);
  const result = checkAvailability.checkAvailability(
    RoomSelect.selectedOptionValue, start, end, roomsData, bookingsData, 570
  );
  storeValue("result", result);
  return result.decision;
})() }}
```

**Room table filter (Table widget tableData property):**

```javascript
{{
  rooms.filter((r) => {
    if (r.capacity < CapacityFilter.inputText) return false;
    const reqEquip = EquipmentFilter.selectedValues;
    if (reqEquip.length > 0) return reqEquip.every((e) => r.equipment.includes(e));
    return true;
  })
}}
```

---

## 5. AC Mapping

| Criterion | Code prototype | Appsmith expression | Status |
|-----------|---------------|---------------------|--------|
| AC1: future start, valid interval | `availability.ts` lines 21–34 | `checkAvailability` JS Object, first two blocks | Fully replicable |
| AC2: max 120 minutes | `availability.ts` lines 37–40 | `checkAvailability` JS Object, third block | Fully replicable |
| AC3: reject blocked room | `availability.ts` lines 43–46 | `checkAvailability` JS Object, fourth block | Fully replicable |
| AC4: reject overlap, touch allowed | `availability.ts` lines 49–64 | `checkAvailability` JS Object, fifth block | Fully replicable |
| AC5: clear decision badge, no mutation | `DecisionBadge.tsx` + pure function | Text widget with conditional color + pure JS function | Fully replicable |
| AC6: responsive layout | `App.tsx` responsive grid | Appsmith responsive canvas (columns stack on mobile) | Partially replicable (see limitations) |

---

## 6. Platform Limitations & Workarounds

| Limitation | Impact | Workaround |
|------------|--------|------------|
| **No `useMemo` equivalent.** Appsmith does not memoize derived state. | The decision must be recomputed on every input change event. | Use `onChange` handlers on TimePicker and Select widgets to call `checkAvailability` and `storeValue("result", ...)`. This is more imperative than the React `useMemo` approach but achieves the same "no stale decision" behavior. |
| **TimePicker returns formatted strings, not minutes.** | Conversion to minutes is needed before rule evaluation. | The `timeToMinutes` helper in the JS Object handles this, mirroring `src/lib/time.ts`. |
| **No built-in timeline widget.** Appsmith has no visual timeline component. | The visual day timeline from `Timeline.tsx` cannot be directly replicated. | **Simulated/incomplete.** Replace with a simple table listing each booking's title and time range for the selected room. A true visual timeline would require a custom HTML widget with inline CSS — possible but fragile and not native. |
| **Responsive layout is coarser.** Appsmith's canvas uses fixed positioning with a "mobile" auto-layout toggle, not CSS grid. | AC6 (responsive) is partially satisfied — widgets stack vertically on mobile but spacing control is limited compared to Tailwind's grid system. | Use Appsmith's responsive "mobile" toggle and set widget widths to 100% on mobile. Accept that fine-grained spacing control is less precise than the code prototype. |
| **No native test runner.** Appsmith does not have a built-in unit test framework for JS Objects. | The 52-test suite from the code prototype cannot be directly ported. | **Simulated/incomplete.** Manual testing only. Validate each AC by entering known inputs and observing the badge/reason output. No automated test results exist for the Appsmith version. |
| **No AbortSignal/cancellation.** Appsmith's JS execution model does not support `AbortSignal`. | The explanation feature's stale-request cancellation cannot be replicated. | **Simulated/incomplete.** The mock explanation would use a simple `setTimeout` with no abort capability. Stale results may briefly appear if the user changes inputs before the delay completes. |
| **storeValue is async.** Appsmith's `storeValue` returns a promise, and widget bindings read from `appsmith.store` on the next render cycle. | There may be a one-frame delay between input change and badge update. | Acceptable for a prototype. The badge updates within the same user interaction, just not synchronously within the same render frame. |
| **No module-level constants.** Appsmith JS Objects do not support `export const` at module scope. | `MOCK_NOW_MIN` and `DAY_END` must be inlined or defined as JS Object properties. | Define them as properties on the JS Object: `MOCK_NOW_MIN: 570, DAY_END: 1440`. |

---

## 7. Simulated or Incomplete Behavior (Explicit Labels)

| Behavior | Label | Explanation |
|----------|-------|-------------|
| Visual day timeline | **Simulated** | Replaced with a text-based booking list. No graphical time axis. |
| Automated test suite | **Incomplete** | No automated tests in Appsmith. Manual validation only. Test results from the code prototype (52 pass, 0 fail) do not apply to the Appsmith version. |
| Explanation request cancellation | **Simulated** | No `AbortSignal` support. Stale explanation results may briefly appear on rapid input changes. |
| Explanation model response | **Simulated** | Mock `setTimeout` delay produces a pre-formatted summary. No real LLM call. Same as the code prototype's mock adapter. |
| Responsive fine-grained spacing | **Incomplete** | Appsmith mobile layout stacks widgets but cannot match Tailwind's 8px spacing grid precision. |
| Decision memoization | **Simulated** | Replaces `useMemo` with imperative `onChange` → `storeValue` pattern. Functionally equivalent but not declarative. |

---

## 8. Implementation Steps (Ordered)

1. **Create a new Appsmith app** named "Smart Campus Room Checker".
2. **Add a JS Object** named `checkAvailability` with the function and helpers from section 4.
3. **Add a JS Object** named `roomsData` with the rooms and bookings arrays from section 3.
4. **Place widgets** on the canvas per the UI controls table in section 2.
5. **Bind the Room Select widget** options to `roomsData` room names and values.
6. **Bind the Room Table** `tableData` to the filter expression from section 4.
7. **Set TimePicker onChange handlers** to call `checkAvailability` and store the result.
8. **Bind the decision badge** text and color to `appsmith.store.result`.
9. **Bind the reason list** to `appsmith.store.result.reasons`.
10. **Add the explanation checkbox and text widget** with a `setTimeout`-based mock that calls a `buildSummary` function and stores the text.
11. **Set the canvas to responsive** mode and verify stacking on mobile width.
12. **Manually validate** each AC using the test cases below (no automated execution).

---

## 9. Manual Validation Cases (Not Automated — No Results Claimed)

These are the inputs to verify manually in the Appsmith app. No test results are claimed — they must be run by hand.

| Case | Room | Start | End | Expected decision | Expected reason key |
|------|------|-------|-----|-------------------|---------------------|
| Valid free slot | Alpha Lab | 13:00 | 14:00 | Available | (none) |
| Overlap with existing | Alpha Lab | 10:30 | 11:30 | Unavailable | overlap |
| Touch point allowed | Alpha Lab | 11:00 | 12:00 | Available | (none) |
| Past start time | Alpha Lab | 09:00 | 10:00 | Unavailable | past_start |
| Exceeds 120 min | Alpha Lab | 13:00 | 15:30 | Unavailable | too_long |
| Blocked room | Gamma Pod | 13:00 | 14:00 | Unavailable | blocked |
| Invalid interval (reversed) | Alpha Lab | 14:00 | 13:00 | Unavailable | invalid_interval |
| Empty time input | Alpha Lab | (empty) | 12:00 | Unavailable | invalid_interval |

---

## 10. What This Plan Does Not Include

- No automated tests for the Appsmith version (platform limitation).
- No database or persistence (data is in-memory JS Objects, same as the code prototype).
- No authentication or user accounts.
- No production deployment.
- No real room data or real personal data.
- No changes to the existing code-based project files.
