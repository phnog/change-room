# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Change Room: a browser app (Vite + React 19 + TypeScript + Zustand) to model a bedroom as a top-down 2D floor plan at real scale. The UI text and code comments are in Brazilian Portuguese; keep new user-facing strings in Portuguese. There is no backend.

## Commands

```
npm run dev      # Vite dev server (http://localhost:5173)
npm run build    # tsc -b && vite build — the type-check is the main correctness gate
npm run lint     # oxlint
```

There is no test framework installed, by the user's explicit choice. Do not add tests or test dependencies unless asked.

## Architecture

**Units and rendering.** Everything is stored in centimeters; nothing in the model depends on pixels. `src/canvas/RoomCanvas.tsx` draws one `<svg>` whose `viewBox` is in cm (zoom/pan just change the viewBox), so proportions are always true. The room's useful area is `[0,W]×[0,H]`; walls are a `WALL_CM` band drawn *outside* it. Strokes on furniture/door sprites use `vector-effect: non-scaling-stroke`.

**State (`src/model/store.ts`).** One Zustand store with `persist` (localStorage key `change-room`). `selectedId` is shared by furniture *and* doors (UUIDs never collide), so anything that reads the selection must check both `items` and `doors`. Selection and the modal state are not persisted.

**Each furniture item is its own layer.** There is no separate layer entity: `items[]` order is the stacking order (last = on top), and each item has `visible`/`locked`. The right-hand "Camadas" drawer (`ui/LayersPanel.tsx`) is just this list plus a "Portas" section. Hidden items are not rendered or collision-checked; locked items get `pointerEvents: none` on the canvas.

**Doors are a separate entity (`doors[]`), not items.** A door lives on a wall (`top|right|bottom|left`) with `offsetCm` along it. `src/canvas/doors.ts` defines a per-wall local frame (x along the wall, y=0 is the inner face, y>0 into the room, wall occupies y∈[-WALL_CM,0]) with `wallMatrix`/`toGlobal` to map to room coordinates; `DoorShape.tsx` draws in that frame. Dragging snaps to the nearest wall (`nearestWall`); `clampDoor` keeps doors inside the wall and is re-applied on room resize and import. When a door is open, its swing sector is tested against visible furniture (`swingPolygon` + `polygonsIntersect`) and turns red if blocked.

**Pointer interaction** is a single `drag` ref in `RoomCanvas` with a union of kinds (`item`, `resize`, `rotate`, `door`, `doorResize`, `pan`) using pointer capture on the svg. Handles (resize/rotate for items, ends/buttons for doors) are rendered after the items so they sit on top. Snapping (grid 5 cm, walls, 15° rotation) is on by default; holding Alt disables it.

**Furniture look.** Items have a `kind` (see `model/kinds.ts`) instead of a color; `canvas/sprites.tsx` draws a top-down SVG per kind, stretched to the item's width×depth, using the `--furn-*` CSS variables (light/dark in `index.css`). `porta` is a special kind: a "piece" (template) of that kind is placed as a **door**, not an item (`placeTemplate` branches on `DOOR_KIND`), and it is excluded from `FURNITURE_KINDS` so a furniture item can't be turned into a door. Unknown kinds fall back to the plain rectangle (`generico`).

**Overlap warnings** (`RoomCanvas` `warnings` memo): outside-the-room is always flagged; collisions between furniture are flagged except for `OVERLAY_KINDS` (tapete, monitor, teclado), which are meant to sit on/under other pieces.

**Modals (no `alert`/`confirm`).** Use the modal system in `src/ui/modalStore.ts` (`useModal`, `askDeleteItem`, `showMessage`) rendered by `ui/Modal.tsx`; `ItemDialog.tsx` is the right-click size editor. While any modal is open, global keyboard shortcuts in `App.tsx` are disabled. Delete/Backspace on a selection opens the delete confirmation rather than deleting directly.

## Data versioning (easy to get wrong)

`Project` (`model/types.ts`) has a `version`. Changing the data shape requires touching all of these together:
1. `types.ts` — bump `version` and update the interfaces.
2. `model/migrate.ts` — add a `migrateVn` step (the chain is v1→v2→…).
3. `model/store.ts` — bump the `version` in the initial state **and** in `persist`'s options, add the step to the `migrate` chain, include the new field in `partialize` and `currentProject()`.
4. `io/exportImport.ts` — chain the new migration in `parseProject` and validate the new fields (it rejects malformed files with Portuguese error messages).

## Gotchas

- macOS is case-insensitive: `src/ui/Modal.tsx` (component) and `src/ui/modalStore.ts` (state) are deliberately named differently; a `modal.ts` next to `Modal.tsx` breaks TypeScript with a casing error.
- `tsconfig.app.json` has `erasableSyntaxOnly` and `noUnusedLocals`/`noUnusedParameters` on, so avoid enums/parameter properties and leftover unused variables (the build fails on them).
- Number inputs go through `ui/NumberField.tsx`, which only commits valid values while typing (so intermediate text like "1" on the way to "120" doesn't break the model).
