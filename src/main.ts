import { applyStaticText, m, setLang } from './i18n.js';

type Kind = 'table' | 'bar';
type DiningTable = { id: number; label: string; kind: Kind; capacity: number };
type AvailableTable = DiningTable & { available: boolean };
type Shape = 'rect' | 'round';
type Marker = {
    tableId: number | null; label: string; kind: Kind; capacity: number;
    shape: Shape; barGroup: number | null; x: number; y: number
};
type Point = { x: number; y: number };
type Candidate = {
    label: string | null; kind: Kind; capacity: number | null; x: number; y: number;
    seats?: Point[] | null; uncertain?: boolean; note?: string | null; shape?: Shape | null; barGroup?: number | null
};
type ExtractionJob = {
    state: 'RUNNING' | 'FAILED' | 'SUCCEEDED';
    source: 'fake' | 'openai' | 'azure';
    candidates: Candidate[];
    outline?: Point[] | null;
    doors?: Door[] | null;
    error: string | null;
};
// outline: optional room outline, corners in order (normalized), drawn as walls on the standard plan.
// A door in the room outline: doorway centre, width as a fraction of the image width, kind and optional label.
// hand is a single door's handing (US convention): standing outside the room, looking at the door as it swings away
// from you into the room, hinges on the left are LH and on the right RH. Unknown handing is drawn as LH.
type Hand = 'LH' | 'RH';
type Door = { x: number; y: number; width: number; kind: 'single' | 'double' | 'sliding'; label: string | null; hand?: Hand | null };

/** The hinge end of a single door's doorway, from its geometry (n points into the room). */
function hingeEnd(door: Door, geometry: { centre: Point; n: Point; width: number }) {
    const { centre, n, width } = geometry;
    // Facing into the room along n (y grows downwards), your left is (n.y, -n.x).
    const side = door.hand === 'RH' ? -1 : 1;
    const hinge = { x: centre.x + side * n.y * width / 2, y: centre.y - side * n.x * width / 2 };
    const latch = { x: 2 * centre.x - hinge.x, y: 2 * centre.y - hinge.y };
    return { hinge, latch };
}

function doorTypeName(door: Door) {
    return door.kind === 'single' ? m.doorSingle(door.hand ?? 'LH', !door.hand)
        : door.kind === 'double' ? m.doorDoubleType : m.doorSlidingType;
}

/** A door's display name: its label, or a name for its kind. */
function doorDisplayName(door: Door) {
    return door.label ?? (door.kind === 'double' ? m.doorDoubleName : door.kind === 'sliding' ? m.doorSlidingName : m.doorName);
}
type Layout = { version: number; markers: Marker[]; outline?: Point[] | null; doors?: Door[] | null };
type Slot = { id: number; startsAt: string; endsAt: string };
type Reservation = {
    id: string; tableIds: number[]; partySize: number; slotId: number; bookingDate: string; cancelledAt: string | null
};
// places: the booked labels, so the list can be shown in the current language; label is kept for older entries.
type SavedReservation = Reservation & { label: string; places?: string; interval: string };

const base = '/restaurants/1';
const plan = base + '/floor-plan';
const markerLimit = 250;
const maxParty = 20;
// Largest table; bigger parties book one bar seat per guest. Matches BookingService.MAX_TABLE_CAPACITY.
const maxTableCapacity = 8;
const defaultCapacity = 2;
// Tables show their capacity; a bar seat always seats one guest.
const placeText = (place: { label: string; kind: Kind; capacity: number }) =>
    place.kind === 'bar' ? place.label : place.label + ' · ' + place.capacity;
const describePlace = (place: { label: string; kind: Kind; capacity: number }) =>
    place.kind === 'bar' ? m.placeBar(place.label) : m.placeTable(place.label, place.capacity);
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);
const select = (id: string) => el<HTMLSelectElement>(id);
const button = (id: string) => el<HTMLButtonElement>(id);
// toggleAttribute also works on inline SVG, which has no `hidden` property.
const show = (id: string, value: boolean) => { document.getElementById(id)?.toggleAttribute('hidden', !value); };
const svg = (id: string) => document.getElementById(id) as unknown as SVGSVGElement;
const message = (id: string, value: string) => { el(id).textContent = value; };

class ApiError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

async function request(path: string, options?: RequestInit, token?: string): Promise<Response> {
    const headers = new Headers(options?.headers);
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const response = await fetch(path, { ...options, headers, cache: 'no-store' });
    if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new ApiError(response.status, problem?.detail || problem?.message || m.requestFailed(response.status));
    }
    return response;
}

async function optionalLayout(path: string, token?: string): Promise<Layout | null> {
    try {
        return await (await request(path, undefined, token)).json();
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
    }
}

function makeButton(label: string, action: () => void) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.addEventListener('click', action);
    return control;
}

function position(control: HTMLElement, point: Point) {
    control.style.left = point.x * 100 + '%';
    control.style.top = point.y * 100 + '%';
}

// ---- Standardised plan ---------------------------------------------------------------------------------------
// Every layout is redrawn in one standard look at the positions from the drawing: tables sized by capacity with
// chairs spaced evenly around them, and each bar as a counter along its stools. The grid is background only.

const planColumns = 40;
type Box = { left: number; top: number; right: number; bottom: number };
type PlanTable = { marker: Marker; cx: number; cy: number; width: number; height: number; round: boolean; chairs: Point[] };
type PlanBar = { counter: Box; stools: Array<{ marker: Marker; cx: number; cy: number }> };
type Plan = {
    columns: number; rows: number; tables: PlanTable[]; bars: PlanBar[]; outline: Point[] | null; doors: Door[]
};

function tableSize(marker: Marker) {
    const seats = Math.max(1, marker.capacity);
    if (marker.shape === 'round') {
        const diameter = seats <= 2 ? 0.9 : seats <= 4 ? 1.2 : seats <= 6 ? 1.5 : seats <= 10 ? 1.9 : 2.3;
        return { width: diameter, height: diameter };
    }
    return { width: seats <= 2 ? 0.9 : 0.9 + (Math.ceil(seats / 2) - 1) * 0.75, height: 0.9 };
}

function chairsFor(table: { cx: number; cy: number; width: number; height: number; round: boolean }, capacity: number) {
    const chairs: Point[] = [];
    if (table.round) {
        const radius = table.width / 2 + 0.3;
        for (let index = 0; index < capacity; index++) {
            const angle = (2 * Math.PI * index) / capacity - Math.PI / 2;
            chairs.push({ x: table.cx + radius * Math.cos(angle), y: table.cy + radius * Math.sin(angle) });
        }
        return chairs;
    }
    const top = Math.ceil(capacity / 2);
    const bottom = capacity - top;
    const left = table.cx - table.width / 2;
    for (let index = 0; index < top; index++) {
        chairs.push({ x: left + ((index + 0.5) * table.width) / top, y: table.cy - table.height / 2 - 0.3 });
    }
    for (let index = 0; index < bottom; index++) {
        chairs.push({ x: left + ((index + 0.5) * table.width) / bottom, y: table.cy + table.height / 2 + 0.3 });
    }
    return chairs;
}

function buildPlan(markers: Marker[], aspect: number, outline: Point[] | null = null, doors: Door[] = []): Plan {
    const columns = planColumns;
    const rows = columns / (aspect > 0 ? aspect : 4 / 3);
    // Bars: stools stay where they were drawn; the counter runs along them on the side facing the room's middle.
    const groups = new Map<number, Marker[]>();
    for (const marker of markers.filter(item => item.kind === 'bar')) {
        const group = marker.barGroup ?? 1;
        groups.set(group, [...(groups.get(group) ?? []), marker]);
    }
    const bars: PlanBar[] = [];
    for (const stools of groups.values()) {
        const placed = stools.map(marker => ({ marker, cx: marker.x * columns, cy: marker.y * rows }));
        const xs = placed.map(stool => stool.cx);
        const ys = placed.map(stool => stool.cy);
        const horizontal = Math.max(...xs) - Math.min(...xs) >= Math.max(...ys) - Math.min(...ys);
        const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
        const across = horizontal ? mean(ys) : mean(xs);
        const side = across < (horizontal ? rows : columns) / 2 ? 1 : -1;
        const offset = across + side * 0.45;
        const counter: Box = horizontal
            ? { left: Math.min(...xs) - 0.4, right: Math.max(...xs) + 0.4, top: offset - 0.18, bottom: offset + 0.18 }
            : { top: Math.min(...ys) - 0.4, bottom: Math.max(...ys) + 0.4, left: offset - 0.18, right: offset + 0.18 };
        bars.push({ counter, stools: placed });
    }

    // Tables: standard size and chairs at exactly the drawn position, so switching views never moves anything.
    const tables: PlanTable[] = markers.filter(item => item.kind === 'table').map(marker => {
        const { width, height } = tableSize(marker);
        const round = marker.shape === 'round';
        const table = { cx: marker.x * columns, cy: marker.y * rows, width, height, round };
        return { marker, ...table, chairs: chairsFor(table, Math.max(1, marker.capacity)) };
    });
    const room = outline && outline.length >= 3 ? outline : null;
    return { columns, rows, tables, bars, outline: room, doors: room ? doors : [] };
}

/** Where each marker's button or label sits on the standardised plan, as fractions of the plan. */
function planAnchors(plan: Plan) {
    const anchors = new Map<Marker, Point>();
    for (const table of plan.tables) anchors.set(table.marker, { x: table.cx / plan.columns, y: table.cy / plan.rows });
    for (const bar of plan.bars) {
        for (const stool of bar.stools) anchors.set(stool.marker, { x: stool.cx / plan.columns, y: stool.cy / plan.rows });
    }
    return anchors;
}

function drawPlan(target: SVGSVGElement, plan: Plan) {
    const ns = 'http://www.w3.org/2000/svg';
    const shape = (name: string, attributes: Record<string, string | number>) => {
        const element = document.createElementNS(ns, name);
        for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
        target.append(element);
    };
    target.replaceChildren();
    target.setAttribute('viewBox', '0 0 ' + plan.columns + ' ' + plan.rows);
    target.setAttribute('preserveAspectRatio', 'none');
    for (let column = 1; column < plan.columns; column++) {
        shape('line', { x1: column, y1: 0, x2: column, y2: plan.rows, stroke: '#ebe7dc', 'stroke-width': 0.025 });
    }
    for (let row = 1; row < plan.rows; row++) {  // rows can be fractional; the last partial row has no line
        shape('line', { x1: 0, y1: row, x2: plan.columns, y2: row, stroke: '#ebe7dc', 'stroke-width': 0.025 });
    }
    if (plan.outline) {
        // Shade everything outside the room, then draw the walls.
        const room = outlinePath(plan.outline, plan.columns, plan.rows);
        shape('path', { d: 'M0 0 H' + plan.columns + ' V' + plan.rows + ' H0 Z ' + room, fill: '#d9d4c7', 'fill-rule': 'evenodd' });
        shape('path', { d: room, fill: 'none', stroke: '#4a4237', 'stroke-width': 0.22, 'stroke-linejoin': 'round' });
    }
    const ink = '#4a4237';
    for (const door of plan.doors) {
        const geometry = plan.outline && doorGeometry(door, plan.outline, plan.columns, plan.rows);
        if (!geometry) continue;
        const { start, end, centre, u, n, width } = geometry;
        // The doorway: a gap in the wall.
        shape('line', { x1: start.x, y1: start.y, x2: end.x, y2: end.y, stroke: '#fbfaf6', 'stroke-width': 0.3 });
        const leaf = (hinge: Point, length: number, towards: Point) => {
            const tip = { x: hinge.x + n.x * length, y: hinge.y + n.y * length };
            const cross = (tip.x - hinge.x) * (towards.y - hinge.y) - (tip.y - hinge.y) * (towards.x - hinge.x);
            shape('line', { x1: hinge.x, y1: hinge.y, x2: tip.x, y2: tip.y, stroke: ink, 'stroke-width': 0.07 });
            shape('path', {
                d: 'M' + tip.x + ' ' + tip.y + ' A' + length + ' ' + length + ' 0 0 ' + (cross > 0 ? 1 : 0) + ' ' + towards.x + ' ' + towards.y,
                fill: 'none', stroke: ink, 'stroke-width': 0.04, 'stroke-dasharray': '0.12 0.08'
            });
        };
        if (door.kind === 'double') {
            leaf(start, width / 2, centre);
            leaf(end, width / 2, centre);
        } else if (door.kind === 'sliding') {
            for (const [offset, from, to] of [[0.07, 0, 0.6], [-0.07, 0.4, 1]] as const) {
                shape('line', {
                    x1: start.x + u.x * width * from + n.x * offset, y1: start.y + u.y * width * from + n.y * offset,
                    x2: start.x + u.x * width * to + n.x * offset, y2: start.y + u.y * width * to + n.y * offset,
                    stroke: ink, 'stroke-width': 0.07
                });
            }
        } else {
            const { hinge, latch } = hingeEnd(door, geometry);
            leaf(hinge, width, latch);
        }
        if (door.label) {
            const entrance = /entr|main|front|入口|玄関/i.test(door.label);
            const text = document.createElementNS(ns, 'text');
            const at = { x: centre.x + n.x * (door.kind === 'sliding' ? 0.6 : width / 2 + 0.6), y: centre.y + n.y * (door.kind === 'sliding' ? 0.6 : width / 2 + 0.6) };
            text.setAttribute('x', String(at.x));
            text.setAttribute('y', String(at.y));
            text.setAttribute('text-anchor', 'middle');
            text.setAttribute('dominant-baseline', 'middle');
            text.setAttribute('font-size', '0.55');
            text.setAttribute('font-weight', entrance ? '700' : '400');
            text.setAttribute('fill', entrance ? '#245843' : ink);
            text.textContent = door.label;
            target.append(text);
        }
    }
    for (const bar of plan.bars) {
        const { left, top, right, bottom } = bar.counter;
        shape('rect', { x: left, y: top, width: right - left, height: bottom - top, rx: 0.12, fill: '#8a6d4b' });
    }
    for (const table of plan.tables) {
        for (const chair of table.chairs) {
            shape('circle', { cx: chair.x, cy: chair.y, r: 0.17, fill: '#ffffff', stroke: '#8a7a5c', 'stroke-width': 0.05 });
        }
        if (table.round) {
            shape('circle', { cx: table.cx, cy: table.cy, r: table.width / 2, fill: '#e9dfcc', stroke: '#8a7a5c', 'stroke-width': 0.05 });
        } else {
            shape('rect', {
                x: table.cx - table.width / 2 + 0.05, y: table.cy - table.height / 2 + 0.05,
                width: table.width - 0.1, height: table.height - 0.1, rx: 0.1,
                fill: '#e9dfcc', stroke: '#8a7a5c', 'stroke-width': 0.05
            });
        }
    }
}

function insideOutline(point: Point, corners: Point[]) {
    let inside = false;
    for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
        const a = corners[i], b = corners[j];
        if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
}

/**
 * Places a door on its nearest wall, in units where x is scaled by scaleX and y by scaleY. Returns the doorway's
 * ends, the wall direction and the normal pointing into the room. The door width is a fraction of the image width.
 */
function doorGeometry(door: Door, outline: Point[], scaleX: number, scaleY: number) {
    const corners = outline.map(corner => ({ x: corner.x * scaleX, y: corner.y * scaleY }));
    const centre = { x: door.x * scaleX, y: door.y * scaleY };
    let best: { a: Point; b: Point; t: number; distance: number } | null = null;
    for (let i = 0; i < corners.length; i++) {
        const a = corners[i], b = corners[(i + 1) % corners.length];
        const dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
        const t = length ? Math.max(0, Math.min(1, ((centre.x - a.x) * dx + (centre.y - a.y) * dy) / length)) : 0;
        const distance = Math.hypot(a.x + t * dx - centre.x, a.y + t * dy - centre.y);
        if (!best || distance < best.distance) best = { a, b, t, distance };
    }
    if (!best) return null;
    const wallLength = Math.hypot(best.b.x - best.a.x, best.b.y - best.a.y);
    if (wallLength === 0) return null;
    const u = { x: (best.b.x - best.a.x) / wallLength, y: (best.b.y - best.a.y) / wallLength };
    const width = Math.min(door.width * scaleX, wallLength * 0.9);
    // Keep the whole doorway on the wall.
    const along = Math.max(width / 2, Math.min(wallLength - width / 2, best.t * wallLength));
    const c = { x: best.a.x + u.x * along, y: best.a.y + u.y * along };
    let n = { x: -u.y, y: u.x };
    const probe = Math.max(width, 0.01) * 0.25;
    if (!insideOutline({ x: c.x + n.x * probe, y: c.y + n.y * probe }, corners)) n = { x: -n.x, y: -n.y };
    return {
        start: { x: c.x - u.x * width / 2, y: c.y - u.y * width / 2 },
        end: { x: c.x + u.x * width / 2, y: c.y + u.y * width / 2 }, centre: c, u, n, width
    };
}

async function imageAspect(blob: Blob) {
    try {
        const bitmap = await createImageBitmap(blob);
        const aspect = bitmap.width / bitmap.height;
        bitmap.close();
        return aspect;
    } catch {
        return 4 / 3;
    }
}

function showImage(id: string, blob: Blob | null) {
    const image = el<HTMLImageElement>(id);
    const oldUrl = image.getAttribute('src');
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    if (blob) image.src = URL.createObjectURL(blob);
    else image.removeAttribute('src');
}

function setCurrent(id: string, current: boolean) {
    if (current) el(id).setAttribute('aria-current', 'page');
    else el(id).removeAttribute('aria-current');
}

function route() {
    const editing = location.hash === '#editor';
    const staff = location.hash === '#staff';
    bookingMode = staff ? 'staff' : 'customer';
    show('booking', !editing);
    show('editor', editing);
    setCurrent('booking-link', !editing && !staff);
    setCurrent('staff-link', staff);
    setCurrent('editor-link', editing);
    show('staff-credential', staff && !staffOpen);
    show('customer-credential', !staff);
    message('booking-title', staff ? m['nav.staff'] : m['nav.booking']);
    message('book', staff ? m.bookStaff : m.bookCustomer);
    renderReservations();
    if (!editing && select('slot').value) void refreshAvailability();
    if (editing && staffOpen && !editorOpened) button('load-draft').click();
}

// When the API runs with ADMIN_AUTH=disabled, staff views need no token and the editor opens the current map directly.
let staffOpen = false;
let editorOpened = false;

async function detectStaffAccess() {
    try {
        await optionalLayout(plan + '/draft');
        staffOpen = true;
    } catch {
        staffOpen = false;
    }
    show('admin-credential', !staffOpen);
    message('load-draft', staffOpen ? m.reloadFloorPlan : m.openEditor);
    route();
}

let draft: Layout = { version: 0, markers: [] };
let existing: DiningTable[] = [];
let selectedMarker: Marker | null = null;
let file: File | null = null;
let hasImage = false;
let dirty = false;
let editorBusy = false;
let editorToken = '';
let extractionRequest = 0;
let extracting = false;
const acceptedPoints = new Set<string>();
const pointKey = (point: Candidate) => point.x + "," + point.y;
// seats: the chairs the AI counted around a suggested table, shown so the owner can check its capacity.
// uncertain: the AI could not tell whether this shape is a table or a seat; it starts unticked for the owner to decide.
type Suggestion = { marker: Marker; seats: Point[]; selected: boolean; uncertain: boolean; note: string | null };
let suggestions: Suggestion[] = [];
// The AI's proposed room outline, reviewed like the other suggestions.
let suggestedOutline: { corners: Point[]; selected: boolean } | null = null;
let suggestedDoors: { doors: Door[]; selected: boolean } | null = null;

/*
 * Undo (no redo) for unsaved additions, removals and moves, newest first. Each step reverses one action on the
 * same objects, so edits to labels, capacities, kinds and door settings are neither recorded nor reverted.
 * Saving, publishing and reloading replace the draft with the server's copy and clear the history.
 */
type UndoStep = { name: string; undo: () => void };
let undoSteps: UndoStep[] = [];
const undoLimit = 50;

function recordUndo(name: string, undo: () => void) {
    undoSteps.push({ name, undo });
    if (undoSteps.length > undoLimit) undoSteps.shift();
}

function clearUndo() {
    undoSteps = [];
}

function undoLast() {
    if (editorBusy) return;
    const step = undoSteps.pop();
    if (!step) return;
    step.undo();
    dirty = true;
    selectMarker(null);
    selectDoor(null);
    renderEditor();
    message('editor-status', m.undone(step.name));
}

/** Records a drag as one move: from where the pointer went down to where it was released. */
function trackMove(pin: HTMLElement, item: Point, name: string) {
    let start: Point | null = null;
    pin.addEventListener('pointerdown', () => { start = { x: item.x, y: item.y }; });
    pin.addEventListener('lostpointercapture', () => {
        const from = start;
        start = null;
        if (!from || (from.x === item.x && from.y === item.y)) return;
        recordUndo(m.undoMove(name), () => { item.x = from.x; item.y = from.y; });
        editorActions();
    });
}

function editorActions() {
    const lastStep = undoSteps.at(-1);
    button('undo').disabled = editorBusy || !lastStep;
    button('undo').title = lastStep ? m.undoTitle(lastStep.name) : m.nothingToUndo;
    button('save-draft').disabled = !hasImage || !dirty || editorBusy;
    button('publish').disabled = !draft.version || dirty || editorBusy;
    const remaining = markerLimit - draft.markers.length;
    const selectedCount = suggestions.filter(suggestion => suggestion.selected).length + (suggestedOutline?.selected ? 1 : 0)
        + (suggestedDoors?.selected ? 1 : 0);
    button('add-center').disabled = !hasImage || editorBusy || remaining === 0;
    button('suggest-seats').disabled = !draft.version || file !== null || editorBusy
        || extracting || remaining === 0 || suggestions.length > 0 || suggestedOutline !== null || suggestedDoors !== null;
    const selectedPlaces = suggestions.filter(suggestion => suggestion.selected).length;
    button('accept-suggestions').disabled = editorBusy || selectedCount === 0 || selectedPlaces > remaining;
    button('remove-outline').disabled = editorBusy;
    show('remove-outline', hasImage && Boolean(draft.outline));
    button('remove-doors').disabled = editorBusy;
    show('remove-doors', hasImage && Boolean(draft.doors?.length));
    button('discard-suggestions').disabled = editorBusy;
    input('image-file').disabled = editorBusy;
    button('apply-image').disabled = file === null || editorBusy;
}

let selectedDoor: Door | null = null;

function selectDoor(door: Door | null) {
    selectedDoor = door;
    if (door) {
        selectedMarker = null;
        show('marker-controls', false);
        select('door-kind').value = door.kind === 'single' ? 'single-' + (door.hand ?? 'LH') : door.kind;
        input('door-label').value = door.label ?? '';
        input('door-width').value = String(Math.round(door.width * 1000) / 10);
    }
    show('door-controls', door !== null);
}

/** Moves a point onto the nearest wall of the draft's room outline (in image fractions). */
function snapToOutline(point: Point): Point | null {
    const outline = draft.outline;
    if (!outline || outline.length < 3) return null;
    let best: Point | null = null;
    let bestDistance = Infinity;
    for (let i = 0; i < outline.length; i++) {
        const a = outline[i], b = outline[(i + 1) % outline.length];
        const dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
        const t = length ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length)) : 0;
        const projection = { x: a.x + t * dx, y: a.y + t * dy };
        const distance = Math.hypot(projection.x - point.x, projection.y - point.y);
        if (distance < bestDistance) { bestDistance = distance; best = projection; }
    }
    return best;
}

function removeMarker(marker: Marker) {
    if (editorBusy) return;
    const index = draft.markers.indexOf(marker);
    draft.markers = draft.markers.filter(item => item !== marker);
    recordUndo(m.undoRemove(marker.label), () => draft.markers.splice(Math.min(index, draft.markers.length), 0, marker));
    if (selectedMarker === marker) selectMarker(null);
    dirty = true;
    renderEditor();
    message('editor-status', m.removed(marker.label));
}

function removeDoor(door: Door) {
    if (editorBusy) return;
    const index = (draft.doors ?? []).indexOf(door);
    draft.doors = (draft.doors ?? []).filter(item => item !== door);
    recordUndo(m.undoRemove(door.label ?? m.doorWord), () => {
        const doors = draft.doors ?? [];
        doors.splice(Math.min(index, doors.length), 0, door);
        draft.doors = doors;
    });
    if (selectedDoor === door) selectDoor(null);
    dirty = true;
    renderEditor();
    message('editor-status', m.removed(door.label ?? m.doorName));
}

function removeButton(name: string, action: () => void) {
    const control = makeButton('×', action);
    control.className = 'remove-item';
    control.setAttribute('aria-label', m.removeNamed(name));
    control.title = m.removeNamed(name);
    return control;
}

function selectMarker(marker: Marker | null) {
    selectedMarker = marker;
    selectDoor(null);
    show('marker-controls', marker !== null);
    if (marker) {
        input('marker-label').value = marker.label;
        select('marker-kind').value = marker.kind;
        input('marker-capacity').value = String(marker.capacity);
        input('marker-capacity').disabled = marker.kind === 'bar';
        show('marker-shape-field', marker.kind === 'table');
        show('marker-bar-field', marker.kind === 'bar');
        select('marker-shape').value = marker.shape;
        input('marker-bar').value = String(marker.barGroup ?? 1);
        input('marker-x').value = String(Number((marker.x * 100).toFixed(3)));
        input('marker-y').value = String(Number((marker.y * 100).toFixed(3)));
    }
}

function coordinates(event: PointerEvent | MouseEvent, map: HTMLElement) {
    const box = map.getBoundingClientRect();
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    return { x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) };
}

function renderEditor() {
    const map = el('editor-map');
    const markers = el('draft-markers');
    const list = el('marker-list');
    markers.replaceChildren();
    list.replaceChildren();
    for (const marker of draft.markers) {
        const choose = () => {
            selectMarker(marker);
            for (const control of markers.querySelectorAll('button')) {
                control.setAttribute('aria-pressed', String(control === pin));
            }
        };
        const pin = makeButton(placeText(marker), choose);
        pin.classList.add('kind-' + marker.kind);
        pin.setAttribute('aria-pressed', String(marker === selectedMarker));
        position(pin, marker);
        pin.addEventListener('pointerdown', event => {
            if (editorBusy || event.button !== 0) return;
            choose();
            pin.setPointerCapture(event.pointerId);
        });
        pin.addEventListener('pointermove', event => {
            if (!pin.hasPointerCapture(event.pointerId)) return;
            Object.assign(marker, coordinates(event, map));
            position(pin, marker);
            selectMarker(marker);
            dirty = true;
            editorActions();
        });
        trackMove(pin, marker, marker.label);
        markers.append(pin);
        const item = document.createElement('li');
        item.className = 'item-row';
        const name = makeButton(describePlace(marker), choose);
        name.classList.add('item-name', 'kind-' + marker.kind);
        item.append(name, removeButton(marker.label, () => removeMarker(marker)));
        list.append(item);
    }
    for (const door of draft.doors ?? []) {
        const name = doorDisplayName(door);
        const chooseDoor = () => {
            selectDoor(door);
            for (const control of markers.querySelectorAll('button')) {
                control.setAttribute('aria-pressed', String(control === doorPin));
            }
        };
        // Single doors show their handing on the pin; "LH?" means unknown, drawn as LH.
        const doorPin = makeButton(door.kind === 'single' ? name + ' · ' + (door.hand ?? 'LH?') : name, chooseDoor);
        doorPin.classList.add('door-pin');
        doorPin.setAttribute('aria-pressed', String(door === selectedDoor));
        position(doorPin, door);
        // Doors slide along the walls: dragging snaps them onto the nearest wall of the outline.
        doorPin.addEventListener('pointerdown', event => {
            if (editorBusy || event.button !== 0) return;
            chooseDoor();
            doorPin.setPointerCapture(event.pointerId);
        });
        doorPin.addEventListener('pointermove', event => {
            if (!doorPin.hasPointerCapture(event.pointerId)) return;
            const snapped = snapToOutline(coordinates(event, map));
            if (!snapped) return;
            Object.assign(door, snapped);
            position(doorPin, door);
            drawOutlineOverlay();
            dirty = true;
            editorActions();
        });
        trackMove(doorPin, door, door.label ?? m.doorWord);
        markers.append(doorPin);
        const item = document.createElement('li');
        item.className = 'item-row';
        const doorName = makeButton(name + ' (' + doorTypeName(door) + ')', chooseDoor);
        doorName.classList.add('item-name', 'kind-door');
        item.append(doorName, removeButton(name, () => removeDoor(door)));
        list.append(item);
    }
    for (const { marker, seats, selected, uncertain } of suggestions) {
        // Uncertain shapes stay visible while unticked so the owner can find them on the map.
        if (!selected && !uncertain) continue;
        for (const seat of seats) {
            const dot = document.createElement('span');
            dot.className = 'suggestion-seat';
            dot.setAttribute('aria-hidden', 'true');
            dot.style.left = seat.x * 100 + '%';
            dot.style.top = seat.y * 100 + '%';
            markers.append(dot);
        }
        const preview = document.createElement('span');
        preview.className = 'suggestion-marker kind-' + marker.kind + (uncertain ? ' uncertain' : '')
            + (selected ? '' : ' unselected');
        preview.textContent = (uncertain ? '? ' : '') + placeText(marker);
        preview.setAttribute('aria-hidden', 'true');
        position(preview, marker);
        markers.append(preview);
    }
    message('items-count', String(draft.markers.length + (draft.doors?.length ?? 0)));
    drawOutlineOverlay();
    const picker = select('seat-picker');
    const previous = picker.value;
    const addGroup = document.createElement('optgroup');
    addGroup.label = m.pickerNew;
    for (const [value, text] of [['table:2', m.pickerTable], ...Array.from({ length: maxTableCapacity }, (_, index) => index + 1).map(count => ['table:' + count, m.pickerTableFor(count)]),
        ['bar', m.pickerBar], ['door:LH', m.pickerDoorLH], ['door:RH', m.pickerDoorRH]]) {
        addGroup.append(new Option(text, value));
    }
    picker.replaceChildren(addGroup);
    const reusable = existing.filter(table => !draft.markers.some(marker => marker.tableId === table.id));
    if (reusable.length) {
        const existingGroup = document.createElement('optgroup');
        existingGroup.label = m.pickerExisting;
        for (const table of reusable) existingGroup.append(new Option(describePlace(table), 'id:' + table.id));
        picker.append(existingGroup);
    }
    // "Table" and "Table for 2" share a value; keep whichever the user picked by index.
    const previousIndex = pickerIndex;
    if (previousIndex < picker.options.length && picker.options[previousIndex]?.value === previous) picker.selectedIndex = previousIndex;
    else if (Array.from(picker.options).some(option => option.value === previous)) picker.value = previous;
    const planPreview = input('editor-plan-toggle').checked && hasImage;
    show('editor-map', hasImage && !planPreview);
    show('editor-plan', planPreview);
    if (planPreview) void renderEditorPlan();
    if ((el('map-json-panel') as HTMLDetailsElement).open) renderMapJson();
    void fitEditorMap();
    editorActions();
}

// Editor map size: "fit" keeps the whole drawing within the window height; "compact" is about half that height,
// so the drawing, the item list and the controls fit on screen together.
type EditorSize = 'fit' | 'compact';
const editorSizeKey = 'sketchseat-editor-size';
const compactHeight = 0.5;
let editorSize: EditorSize = (() => {
    try { return localStorage.getItem(editorSizeKey) === 'compact' ? 'compact' : 'fit'; } catch { return 'fit'; }
})();

async function fitEditorMap() {
    button('editor-size-fit').setAttribute('aria-pressed', String(editorSize === 'fit'));
    button('editor-size-compact').setAttribute('aria-pressed', String(editorSize === 'compact'));
    const image = el<HTMLImageElement>('draft-image');
    if (image.getAttribute('src') && !image.complete) await image.decode().catch(() => undefined);
    const height = editorSize === 'fit' ? window.innerHeight - 24 : window.innerHeight * compactHeight;
    const maxWidth = Math.floor(Math.max(200, height) * imageAspectOf(image)) + 'px';
    for (const id of ['editor-map', 'editor-plan']) el(id).style.maxWidth = maxWidth;
}

function setEditorSize(size: EditorSize) {
    editorSize = size;
    try { localStorage.setItem(editorSizeKey, size); } catch { /* The choice still applies to this page. */ }
    void fitEditorMap().then(() => {
        if (size !== 'fit') return;
        const visible = ['editor-map', 'editor-plan'].map(id => el(id)).find(map => !map.hidden);
        visible?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
}

button('editor-size-compact').onclick = () => setEditorSize('compact');
button('editor-size-fit').onclick = () => setEditorSize('fit');

/**
 * The current map in the AI's output format, ready to pair with the drawing as a few-shot example. Chair
 * positions are not stored, so they are generated evenly around each table from its capacity.
 */
function exampleJson() {
    // Rounded and kept inside the image, because the AI's format only allows coordinates from 0 to 1.
    const round = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;
    const aspect = imageAspectOf(el<HTMLImageElement>('draft-image'));
    const tables = draft.markers.filter(marker => marker.kind === 'table').map(marker => {
        const seats = Array.from({ length: marker.capacity }, (_, index) => {
            const angle = (2 * Math.PI * index) / marker.capacity - Math.PI / 2;
            // A small ring in image-width units, corrected for the image's aspect ratio so it stays circular.
            return { x: round(marker.x + 0.03 * Math.cos(angle)), y: round(marker.y + 0.03 * aspect * Math.sin(angle)) };
        });
        return {
            label: marker.label, shape: marker.shape, x: round(marker.x), y: round(marker.y), seats,
            uncertain: false, reason: null
        };
    });
    const groups = new Map<number, Marker[]>();
    for (const marker of draft.markers.filter(item => item.kind === 'bar')) {
        groups.set(marker.barGroup ?? 1, [...(groups.get(marker.barGroup ?? 1) ?? []), marker]);
    }
    const bars = [...groups.entries()].sort(([a], [b]) => a - b).map(([, stools]) => ({
        label: null, seats: stools.map(stool => ({ label: stool.label, x: round(stool.x), y: round(stool.y) }))
    }));
    return {
        outline: draft.outline ? draft.outline.map(corner => ({ x: round(corner.x), y: round(corner.y) })) : null,
        doors: (draft.doors ?? []).map(door => ({
            label: door.label, kind: door.kind, hand: door.kind === 'single' ? door.hand ?? null : null,
            x: round(door.x), y: round(door.y), width: round(door.width)
        })),
        tables, bars
    };
}

function renderMapJson() {
    el<HTMLTextAreaElement>('map-json').value = JSON.stringify(exampleJson(), null, 2);
}

el('map-json-panel').addEventListener('toggle', () => renderMapJson());
button('copy-map-json').onclick = async () => {
    renderMapJson();
    try {
        await navigator.clipboard.writeText(el<HTMLTextAreaElement>('map-json').value);
        message('map-json-status', m.copied);
    } catch {
        el<HTMLTextAreaElement>('map-json').select();
        message('map-json-status', m.copyBlocked);
    }
};

let editorPlanRequest = 0;

async function renderEditorPlan() {
    const ticket = ++editorPlanRequest;
    const image = el<HTMLImageElement>('draft-image');
    if (!image.complete) await image.decode().catch(() => undefined);
    if (ticket !== editorPlanRequest) return;
    const aspect = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 4 / 3;
    // The invisible copy of the drawing gives the preview exactly the drawing's size.
    el<HTMLImageElement>('editor-plan-image').src = image.src;
    const plan = buildPlan(draft.markers, aspect, draft.outline ?? null, draft.doors ?? []);
    drawPlan(svg('editor-plan-svg'), plan);
    const labels = el('editor-plan-labels');
    labels.replaceChildren();
    for (const [marker, anchor] of planAnchors(plan)) {
        const label = document.createElement('span');
        label.className = 'plan-label kind-' + marker.kind;
        label.textContent = placeText(marker);
        position(label, anchor);
        labels.append(label);
    }
}

function nextLabel(kind: Kind, taken: Marker[]) {
    const prefix = kind === 'bar' ? 'B' : 'T';
    let sequence = 1;
    while (taken.some(marker => marker.label === prefix + sequence)) sequence++;
    return prefix + sequence;
}

let pickerIndex = 0;
select('seat-picker').addEventListener('change', () => { pickerIndex = select('seat-picker').selectedIndex; });

function addDoor(x: number, y: number, hand: Hand = 'LH') {
    const snapped = snapToOutline({ x, y });
    if (!snapped) {
        message('editor-status', m.doorsNeedOutline);
        return;
    }
    if ((draft.doors ?? []).length >= 20) {
        message('editor-status', m.maxDoors);
        return;
    }
    const door: Door = { ...snapped, width: 0.06, kind: 'single', label: null, hand };
    draft.doors = [...(draft.doors ?? []), door];
    recordUndo(m.undoAddDoor(hand), () => { draft.doors = (draft.doors ?? []).filter(item => item !== door); });
    dirty = true;
    selectDoor(door);
    renderEditor();
    message('editor-status', m.doorAdded);
}

function addMarker(x: number, y: number) {
    if (!hasImage || editorBusy) return;
    const choice = select('seat-picker').value;
    if (choice === 'door:LH' || choice === 'door:RH') {
        addDoor(x, y, choice === 'door:RH' ? 'RH' : 'LH');
        return;
    }
    if (draft.markers.length >= markerLimit) return;
    const table = choice.startsWith('id:') ? existing.find(candidate => candidate.id === Number(choice.slice(3))) : undefined;
    const kind: Kind = table?.kind ?? (choice === 'bar' ? 'bar' : 'table');
    const capacity = table?.capacity ?? (kind === 'bar' ? 1 : choice.startsWith('table:') ? Number(choice.slice(6)) : defaultCapacity);
    const marker: Marker = {
        tableId: table?.id ?? null, label: table?.label ?? nextLabel(kind, draft.markers), kind, capacity,
        shape: kind === 'bar' ? 'round' : 'rect', barGroup: kind === 'bar' ? 1 : null, x, y
    };
    draft.markers.push(marker);
    recordUndo(m.undoAdd(marker.label), () => { draft.markers = draft.markers.filter(item => item !== marker); });
    dirty = true;
    selectMarker(marker);
    renderEditor();
}

function outlinePath(corners: Point[], scaleX = 1, scaleY = 1) {
    return corners.map((corner, index) => (index ? 'L' : 'M') + corner.x * scaleX + ' ' + corner.y * scaleY).join(' ') + ' Z';
}

/** Draws the draft's outline (solid) and a proposed outline (dashed) over the drawing in the editor. */
function drawOutlineOverlay() {
    const overlay = svg('draft-outline');
    overlay.replaceChildren();
    const add = (corners: Point[], stroke: string, dashed: boolean) => {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', outlinePath(corners));
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', stroke);
        path.setAttribute('stroke-width', '3');
        path.setAttribute('vector-effect', 'non-scaling-stroke');
        if (dashed) path.setAttribute('stroke-dasharray', '8 6');
        overlay.append(path);
    };
    if (draft.outline) add(draft.outline, '#245843', false);
    if (suggestedOutline?.selected) add(suggestedOutline.corners, '#684811', true);
    // Doors: a thick mark across each doorway, on the outline they will be drawn with.
    const doorMarks = (doors: Door[], outline: Point[] | null | undefined, stroke: string) => {
        if (!outline) return;
        const aspect = imageAspectOf(el<HTMLImageElement>('draft-image'));
        for (const door of doors) {
            const geometry = doorGeometry(door, outline, 1, 1 / aspect);
            if (!geometry) continue;
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', String(geometry.start.x)); line.setAttribute('y1', String(geometry.start.y * aspect));
            line.setAttribute('x2', String(geometry.end.x)); line.setAttribute('y2', String(geometry.end.y * aspect));
            line.setAttribute('stroke', stroke);
            line.setAttribute('stroke-width', '7');
            line.setAttribute('stroke-linecap', 'butt');
            line.setAttribute('vector-effect', 'non-scaling-stroke');
            overlay.append(line);
            if (door.kind === 'single') {
                // A dot on the hinge end, so the handing can be checked against the drawing.
                const { hinge } = hingeEnd(door, geometry);
                // The overlay is stretched to the image (viewBox 0 0 1 1), so an ellipse here looks round.
                const dot = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
                dot.setAttribute('cx', String(hinge.x)); dot.setAttribute('cy', String(hinge.y * aspect));
                dot.setAttribute('rx', '0.008'); dot.setAttribute('ry', String(0.008 * aspect));
                dot.setAttribute('fill', '#3a1d06');
                overlay.append(dot);
            }
        }
    };
    if (draft.doors?.length) doorMarks(draft.doors, draft.outline, '#bf5d14');
    if (suggestedDoors?.selected) doorMarks(suggestedDoors.doors, suggestedOutline?.selected ? suggestedOutline.corners : draft.outline, '#e8a35f');
}

function imageAspectOf(image: HTMLImageElement) {
    return image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 4 / 3;
}

function renderSuggestions() {
    const list = el('suggestion-list');
    list.replaceChildren();
    if (suggestedOutline) {
        const outline = suggestedOutline;
        const label = document.createElement('label');
        const choice = document.createElement('input');
        choice.type = 'checkbox';
        choice.checked = outline.selected;
        choice.onchange = () => {
            outline.selected = choice.checked;
            renderEditor();
        };
        label.append(choice, m.suggestOutline(outline.corners.length, Boolean(draft.outline)));
        list.append(label);
    }
    if (suggestedDoors) {
        const doors = suggestedDoors;
        const label = document.createElement('label');
        const choice = document.createElement('input');
        choice.type = 'checkbox';
        choice.checked = doors.selected;
        choice.onchange = () => {
            doors.selected = choice.checked;
            renderEditor();
        };
        const names = doors.doors.map(door => m.suggestDoorName(door.label, doorTypeName(door))).join(', ');
        label.append(choice, m.suggestDoors(doors.doors.length, names, Boolean(draft.doors?.length)));
        list.append(label);
    }
    for (const suggestion of suggestions) {
        const label = document.createElement('label');
        const choice = document.createElement('input');
        choice.type = 'checkbox';
        choice.checked = suggestion.selected;
        choice.onchange = () => {
            suggestion.selected = choice.checked;
            renderEditor();
        };
        const { marker, seats, uncertain, note } = suggestion;
        if (uncertain) label.classList.add('uncertain');
        label.append(choice, (uncertain ? m.checkPrefix : '') + (marker.kind === 'bar' ? describePlace(marker)
            : uncertain ? m.suggestUncertain(marker.label, note ?? m.unclearShape)
                : seats.length ? m.suggestCounted(marker.label, seats.length)
                    : m.suggestNoSeats(marker.label, marker.capacity)));
        list.append(label);
    }
    show('suggestion-review', suggestions.length > 0 || suggestedOutline !== null || suggestedDoors !== null);
    renderEditor();
}

let progressTimer: number | undefined;

function aiProgressText(seconds: number) {
    if (seconds < 3) return m.aiSending;
    if (seconds < 45) return m.aiReading;
    if (seconds < 90) return m.aiStill;
    return m.aiSlow;
}

function startProgress() {
    stopProgress();
    const started = Date.now();
    const render = () => {
        const seconds = Math.floor((Date.now() - started) / 1000);
        const box = el('ai-progress');
        box.replaceChildren();
        const time = document.createElement('strong');
        time.textContent = m.aiTimer(seconds);
        box.append(time, m.aiProgressLine(aiProgressText(seconds)));
    };
    render();
    show('ai-progress', true);
    progressTimer = window.setInterval(render, 1000);
    return () => Math.round((Date.now() - started) / 1000);
}

function stopProgress() {
    if (progressTimer !== undefined) window.clearInterval(progressTimer);
    progressTimer = undefined;
    show('ai-progress', false);
}

function clearExtraction() {
    extractionRequest++;
    extracting = false;
    suggestions = [];
    suggestedOutline = null;
    suggestedDoors = null;
    stopProgress();
}

button('suggest-seats').onclick = async () => {
    const attempt = ++extractionRequest;
    const endpoint = plan + '/draft/' + draft.version + '/extraction';
    const token = editorToken;
    extracting = true;
    editorActions();
    message('editor-status', '');
    const elapsed = startProgress();

    try {
        const getJob = async (method: string): Promise<ExtractionJob> =>
            (await request(endpoint, { method, signal: AbortSignal.timeout(15_000) }, token)).json();
        const deadline = Date.now() + 130_000;
        let job = await getJob('POST');
        while (job.state === 'RUNNING' && attempt === extractionRequest) {
            await new Promise(resolve => setTimeout(resolve, 1_500));
            if (attempt !== extractionRequest) return;
            if (Date.now() >= deadline) throw new Error(m.aiTooLong);
            job = await getJob('GET');
        }
        if (attempt !== extractionRequest) return;
        if (job.state === 'FAILED') {
            message('editor-status', m.aiFailed(elapsed(), job.error));
            return;
        }

        const remaining = markerLimit - draft.markers.length;
        const chosen: Marker[] = [];
        const chosenSeats: Point[][] = [];
        const chosenFlags: Array<{ uncertain: boolean; note: string | null }> = [];
        for (const candidate of job.candidates) {
            if (chosen.length >= remaining) break;
            if (acceptedPoints.has(pointKey(candidate))) continue;
            const placed = [...draft.markers, ...chosen];
            // Bar stools sit close together, so only skip a bar seat that lands almost on top of another marker.
            const minimum = candidate.kind === 'bar' ? 0.012 : 0.025;
            if (placed.some(marker => Math.hypot(marker.x - candidate.x, marker.y - candidate.y) < minimum)) continue;
            chosen.push({
                tableId: null, kind: candidate.kind, x: candidate.x, y: candidate.y,
                label: candidate.label ?? nextLabel(candidate.kind, placed),
                capacity: candidate.kind === 'bar' ? 1 : Math.min(candidate.capacity ?? defaultCapacity, maxTableCapacity),
                shape: candidate.kind === 'bar' ? 'round' : candidate.shape ?? 'rect',
                barGroup: candidate.kind === 'bar' ? candidate.barGroup ?? 1 : null
            });
            chosenSeats.push(candidate.kind === 'table' ? candidate.seats ?? [] : []);
            chosenFlags.push({ uncertain: candidate.uncertain === true, note: candidate.note ?? null });
        }
        suggestions = chosen.map((marker, index) => ({
            marker, seats: chosenSeats[index], ...chosenFlags[index], selected: !chosenFlags[index].uncertain
        }));
        const unclear = suggestions.filter(suggestion => suggestion.uncertain).length;
        suggestedOutline = job.outline && job.outline.length >= 3 ? { corners: job.outline, selected: true } : null;
        suggestedDoors = job.doors?.length ? { doors: job.doors, selected: true } : null;
        const outlineNote = m.aiOutlineNote(suggestedOutline?.corners.length ?? null, suggestedDoors?.doors.length ?? null);
        sampleSuggestions = job.source === 'fake';
        renderSuggestionTitle();
        renderSuggestions();
        const found = m.aiFinished(elapsed());
        message('editor-status', (suggestions.length
            ? found + (job.source === 'fake' ? m.aiSampleOnly : m.aiSuggested(summarize(chosen), unclear))
            : found + m.aiNoneFound) + outlineNote);
    } catch (error) {
        if (attempt === extractionRequest) {
            message('editor-status', error instanceof Error ? error.message : m.aiLoadFailed);
        }
    } finally {
        if (attempt === extractionRequest) {
            extracting = false;
            stopProgress();
            editorActions();
        }
    }
};

function summarize(markers: Marker[]) {
    const tables = markers.filter(marker => marker.kind === 'table').length;
    return m.summary(tables, markers.length - tables);
}

// Whether the current suggestions are the fixed samples (no AI configured), for the review panel's title.
let sampleSuggestions = false;

function renderSuggestionTitle() {
    message('suggestion-title', sampleSuggestions ? m['suggestions.sample'] : m['suggestions.ai']);
}

button('accept-suggestions').onclick = () => {
    const accepted = suggestions.filter(suggestion => suggestion.selected).map(suggestion => suggestion.marker);
    const outline = suggestedOutline?.selected ? suggestedOutline.corners : null;
    const doors = suggestedDoors?.selected ? suggestedDoors.doors : null;
    if ((!accepted.length && !outline && !doors) || draft.markers.length + accepted.length > markerLimit) return;
    for (const marker of accepted) acceptedPoints.add(pointKey(marker));
    const previousOutline = draft.outline ?? null, previousDoors = draft.doors ?? [];
    draft.markers.push(...accepted);
    if (outline) draft.outline = outline;
    if (doors) draft.doors = doors;
    recordUndo(m.undoAddSuggestions, () => {
        draft.markers = draft.markers.filter(item => !accepted.includes(item));
        for (const marker of accepted) acceptedPoints.delete(pointKey(marker));
        if (outline) draft.outline = previousOutline;
        if (doors) draft.doors = previousDoors;
    });
    dirty = true;
    suggestions = [];
    suggestedOutline = null;
    suggestedDoors = null;
    selectMarker(accepted[0] ?? null);
    renderSuggestions();
    message('editor-status', m.suggestionsAdded);
};

button('discard-suggestions').onclick = () => {
    suggestions = [];
    suggestedOutline = null;
    suggestedDoors = null;
    renderSuggestions();
    message('editor-status', m.suggestionsDismissed);
};

let markersHidden = false;

function setMarkersHidden(hidden: boolean) {
    markersHidden = hidden;
    el('editor-map').classList.toggle('markers-hidden', hidden);
    button('toggle-markers').setAttribute('aria-pressed', String(hidden));
    message('toggle-markers', hidden ? m.showMarkers : m.hideMarkers);
}

button('toggle-markers').onclick = () => setMarkersHidden(!markersHidden);
// H flips between the bare drawing and the identified markers, unless the user is typing in a field.
document.addEventListener('keydown', event => {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement
        || event.target instanceof HTMLTextAreaElement;
    if (event.key.toLowerCase() === 'h' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey
        && location.hash === '#editor' && !el('tools').hidden) {
        setMarkersHidden(!markersHidden);
    }
    // Ctrl+Z (⌘Z on a Mac) undoes the last addition, removal or move. Fields keep their own text undo.
    if (event.key.toLowerCase() === 'z' && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && !typing
        && location.hash === '#editor' && !el('tools').hidden) {
        event.preventDefault();
        undoLast();
    }
});
button('undo').onclick = () => undoLast();

el('editor-map').addEventListener('click', event => {
    // While markers are hidden the map is for looking only, so a click does not place a table.
    if (markersHidden || event.target !== el('draft-image')) return;
    const point = coordinates(event, el('editor-map'));
    addMarker(point.x, point.y);
});
button('add-center').onclick = () => addMarker(0.5, 0.5);
button('remove-outline').onclick = () => {
    if (editorBusy || !draft.outline) return;
    const previous = draft.outline;
    draft.outline = null;
    recordUndo(m.undoRemoveOutline, () => { draft.outline = previous; });
    dirty = true;
    renderEditor();
    message('editor-status', m.outlineRemoved);
};
button('remove-doors').onclick = () => {
    if (editorBusy || !draft.doors?.length) return;
    const previous = draft.doors;
    draft.doors = [];
    recordUndo(m.undoRemoveDoors, () => { draft.doors = previous; });
    dirty = true;
    renderEditor();
    message('editor-status', m.doorsRemoved);
};
input('marker-label').onchange = () => {
    if (!selectedMarker || editorBusy) return;
    selectedMarker.label = input('marker-label').value;
    dirty = true;
    renderEditor();
};
select('marker-kind').onchange = () => {
    if (!selectedMarker || editorBusy) return;
    selectedMarker.kind = select('marker-kind').value === 'bar' ? 'bar' : 'table';
    selectedMarker.capacity = selectedMarker.kind === 'bar' ? 1 : Math.max(selectedMarker.capacity, defaultCapacity);
    selectedMarker.barGroup = selectedMarker.kind === 'bar' ? selectedMarker.barGroup ?? 1 : null;
    selectedMarker.shape = selectedMarker.kind === 'bar' ? 'round' : selectedMarker.shape;
    dirty = true;
    selectMarker(selectedMarker);
    renderEditor();
};
select('marker-shape').onchange = () => {
    if (!selectedMarker || editorBusy || selectedMarker.kind === 'bar') return;
    selectedMarker.shape = select('marker-shape').value === 'round' ? 'round' : 'rect';
    dirty = true;
    renderEditor();
};
input('marker-bar').onchange = () => {
    if (!selectedMarker || editorBusy || selectedMarker.kind !== 'bar') return;
    const group = input('marker-bar').valueAsNumber;
    if (Number.isInteger(group) && group >= 1 && group <= 20) {
        selectedMarker.barGroup = group;
        dirty = true;
    }
    selectMarker(selectedMarker);
    renderEditor();
};
input('editor-plan-toggle').onchange = () => renderEditor();
input('marker-capacity').onchange = () => {
    if (!selectedMarker || editorBusy || selectedMarker.kind === 'bar') return;
    const capacity = input('marker-capacity').valueAsNumber;
    if (Number.isInteger(capacity) && capacity >= 1 && capacity <= maxTableCapacity) {
        selectedMarker.capacity = capacity;
        dirty = true;
    }
    selectMarker(selectedMarker);
    renderEditor();
};
for (const axis of ['x', 'y'] as const) {
    const coordinate = input('marker-' + axis);
    coordinate.onchange = () => {
        if (!selectedMarker || editorBusy) return;
        if (coordinate.value === '' || !coordinate.checkValidity()) {
            selectMarker(selectedMarker);
            return;
        }
        const moved = selectedMarker, from = { x: moved.x, y: moved.y };
        moved[axis] = coordinate.valueAsNumber / 100;
        if (moved[axis] !== from[axis]) recordUndo(m.undoMove(moved.label), () => { moved.x = from.x; moved.y = from.y; });
        dirty = true;
        renderEditor();
    };
}
button('remove-marker').onclick = () => { if (selectedMarker) removeMarker(selectedMarker); };
button('remove-door').onclick = () => { if (selectedDoor) removeDoor(selectedDoor); };
select('door-kind').onchange = () => {
    if (!selectedDoor || editorBusy) return;
    const kind = select('door-kind').value;
    selectedDoor.kind = kind === 'double' || kind === 'sliding' ? kind : 'single';
    selectedDoor.hand = kind === 'single-RH' ? 'RH' : kind === 'single-LH' ? 'LH' : null;
    dirty = true;
    renderEditor();
};
input('door-label').onchange = () => {
    if (!selectedDoor || editorBusy) return;
    selectedDoor.label = input('door-label').value.trim() || null;
    dirty = true;
    renderEditor();
};
input('door-width').onchange = () => {
    if (!selectedDoor || editorBusy) return;
    const percent = input('door-width').valueAsNumber;
    if (percent >= 1 && percent <= 30) {
        selectedDoor.width = percent / 100;
        dirty = true;
    }
    selectDoor(selectedDoor);
    renderEditor();
};
input('image-file').onchange = () => {
    const upload = input('image-file').files?.[0];
    if (!upload) return;
    if (upload.size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg'].includes(upload.type)) {
        message('editor-status', m.imageInvalid);
        input('image-file').value = '';
        return;
    }
    file = upload;
    acceptedPoints.clear();
    clearExtraction();
    hasImage = true;
    dirty = true;
    showImage('draft-image', file);
    renderSuggestions();
    message('editor-status', m.imageSelected);
};

async function editorTask(action: () => Promise<void>) {
    if (editorBusy) return;
    editorBusy = true;
    button('load-draft').disabled = true;
    editorActions();
    try {
        await action();
    } catch (error) {
        message('editor-status', error instanceof Error ? error.message : String(error));
    } finally {
        editorBusy = false;
        button('load-draft').disabled = false;
        editorActions();
    }
}

button('load-draft').onclick = () => void editorTask(async () => {
    if (dirty && !confirm(m.confirmDiscard)) return;
    const token = input('admin-token').value.trim();
    const layout = await optionalLayout(plan + '/draft', token);
    const image = layout && await (await request(plan + '/draft/image/' + layout.version, undefined, token)).blob();
    existing = await (await request(base + '/tables')).json();
    editorToken = token;
    editorOpened = true;
    draft = layout ?? { version: 0, markers: [] };
    clearUndo();
    acceptedPoints.clear();
    clearExtraction();
    hasImage = image !== null;
    file = null;
    dirty = false;
    input('image-file').value = '';
    showImage('draft-image', image);
    selectMarker(null);
    show('tools', true);
    renderSuggestions();
    message('editor-status', layout ? m.floorPlanLoaded : m.chooseImage);
});

async function saveDraft() {
    const form = new FormData();
    form.append('draft', new Blob([JSON.stringify({ baseVersion: draft.version, markers: draft.markers, outline: draft.outline ?? null,
        doors: draft.doors ?? [] })],
        { type: 'application/json' }), 'draft.json');
    if (file) form.append('image', file);
    draft = await (await request(plan + '/draft', { method: 'PUT', body: form }, editorToken)).json();
    clearUndo();
    clearExtraction();
    file = null;
    input('image-file').value = '';
    dirty = false;
    selectMarker(null);
    renderSuggestions();
}

button('save-draft').onclick = () => void editorTask(async () => {
    await saveDraft();
    message('editor-status', m.draftSaved);
});

button('apply-image').onclick = () => void editorTask(async () => {
    await saveDraft();
    message('editor-status', m.imageApplied);
});

button('publish').onclick = () => void editorTask(async () => {
    draft = await (await request(plan + '/draft/' + draft.version + '/publish', { method: 'POST' }, editorToken)).json();
    clearUndo();
    existing = draft.markers.flatMap(marker => marker.tableId === null ? []
        : [{ id: marker.tableId, label: marker.label, kind: marker.kind, capacity: marker.capacity }]);
    selectMarker(null);
    renderEditor();
    message('editor-status', m.published);
    void refreshAvailability();
});

type BookingMode = 'customer' | 'staff';
let bookingMode: BookingMode = 'customer';
// Either one table that fits the party, or one bar seat per guest.
let selection: DiningTable[] = [];
let availabilityRequest = 0;
let submitting = false;
let pending: { signature: string; token: string; path: string; key: string } | null = null;
const storageKeys = { customer: 'sketchseat-reservations', staff: 'sketchseat-staff-reservations' };
const reservations = { customer: loadReservations('customer'), staff: loadReservations('staff') };

function loadReservations(mode: BookingMode): SavedReservation[] {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKeys[mode]) ?? '[]');
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

function reservationPath(mode: BookingMode) {
    return base + (mode === 'staff' ? '/staff/reservations' : '/reservations');
}

function bookingToken(mode: BookingMode) {
    return input(mode === 'staff' ? 'staff-token' : 'customer-token').value.trim();
}

function partySize() {
    const size = input('party-size').valueAsNumber;
    return Number.isInteger(size) && size >= 1 && size <= maxParty ? size : 0;
}

function selectionReady() {
    const party = partySize();
    if (!party || selection.length === 0) return false;
    if (selection[0].kind === 'table') return selection.length === 1 && selection[0].capacity >= party;
    return selection.length === party && selection.every(place => place.kind === 'bar');
}

function selectionStatus() {
    const party = partySize();
    if (!party) return m.enterParty(maxParty);
    if (selection.length === 0) return m.selectPrompt(party);
    if (selection[0].kind === 'table') return m.tableSelected(describePlace(selection[0]), party);
    const names = selection.map(place => place.label).join(', ');
    return selection.length === party ? m.barSelected(names, party) : m.barPartial(selection.length, party, names);
}

function saveReservations(mode: BookingMode) {
    try { localStorage.setItem(storageKeys[mode], JSON.stringify(reservations[mode])); }
    catch { /* The current page still retains the reservation. */ }
    if (mode === bookingMode) renderReservations();
}

function renderReservations() {
    const mode = bookingMode;
    const list = el('reservations');
    list.replaceChildren();
    for (const reservation of reservations[mode]) {
        const item = document.createElement('li');
        const label = reservation.places ? m.partyOf(reservation.places, reservation.partySize) : reservation.label;
        item.textContent = label + ' · ' + reservation.bookingDate + ' · ' + reservation.interval;
        if (reservation.cancelledAt) {
            item.append(m.cancelledSuffix);
        } else {
            const cancel = makeButton(m.cancel, async () => {
                cancel.disabled = true;
                try {
                    await request(reservationPath(mode) + '/' + reservation.id, { method: 'DELETE' }, bookingToken(mode));
                    reservation.cancelledAt = new Date().toISOString();
                    saveReservations(mode);
                    await refreshAvailability(mode === bookingMode ? m.reservationCancelled : undefined);
                } catch (error) {
                    if (mode === bookingMode) {
                        message('booking-status', error instanceof Error ? error.message : String(error));
                    }
                    cancel.disabled = false;
                }
            });
            item.append(cancel);
        }
        list.append(item);
    }
}

function refreshSelection(container: HTMLElement) {
    for (const control of container.querySelectorAll<HTMLButtonElement>('button[data-id]')) {
        control.setAttribute('aria-pressed', String(selection.some(place => String(place.id) === control.dataset.id)));
    }
    button('book').disabled = submitting || !selectionReady();
    message('booking-status', selectionStatus());
}

function placeButton(container: HTMLElement, place: AvailableTable) {
    const party = partySize();
    const fits = place.kind === 'bar' || place.capacity >= party;
    const pin = makeButton(placeText(place), () => {
        if (place.kind === 'table') {
            selection = [place];
        } else if (selection.some(chosen => chosen.id === place.id)) {
            selection = selection.filter(chosen => chosen.id !== place.id);
        } else {
            if (selection[0]?.kind === 'table') selection = [];
            if (selection.length >= party) {
                message('booking-status', m.partyFull(party));
                return;
            }
            selection = [...selection, place];
        }
        refreshSelection(container);
    });
    pin.dataset.id = String(place.id);
    pin.classList.add('kind-' + place.kind);
    pin.setAttribute('aria-pressed', 'false');
    if (!place.available || !fits) {
        pin.disabled = true;
        pin.setAttribute('aria-label', describePlace(place) + (place.available ? m.tooSmallAria : m.unavailableAria));
        pin.title = place.available ? m.tooSmallTitle(place.capacity, party) : m.alreadyBooked;
    }
    container.append(pin);
    return pin;
}

// Customers see the standardised plan by default; the original drawing is one click away while both are compared.
type MapView = 'plan' | 'drawing';
const viewKey = 'sketchseat-map-view';
let mapView: MapView = (() => {
    try { return localStorage.getItem(viewKey) === 'drawing' ? 'drawing' : 'plan'; } catch { return 'plan'; }
})();

function setMapView(view: MapView) {
    mapView = view;
    try { localStorage.setItem(viewKey, view); } catch { /* The choice still applies to this page. */ }
    void refreshAvailability();
}

/**
 * Sizes the booking map so the whole plan is visible without scrolling: as wide as its column, but no taller
 * than the space left below it in the window. The width is derived from the drawing's aspect ratio, so the
 * drawing, the standard plan and the markers stay aligned.
 */
async function fitBookingMap() {
    const map = el('customer-map');
    if (map.hidden) return;
    const image = el<HTMLImageElement>('published-image');
    if (!image.complete) await image.decode().catch(() => undefined);
    const aspect = imageAspectOf(image);
    const top = map.getBoundingClientRect().top + window.scrollY;
    const available = Math.max(240, window.innerHeight - top - 16);
    map.style.maxWidth = Math.floor(available * aspect) + 'px';
}

let fitFrame = 0;
window.addEventListener('resize', () => {
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(() => { void fitBookingMap(); void fitEditorMap(); });
});

button('view-plan').onclick = () => setMapView('plan');
button('view-drawing').onclick = () => setMapView('drawing');

async function refreshAvailability(result?: string) {
    const version = ++availabilityRequest;
    const staff = bookingMode === 'staff';
    selection = [];
    button('book').disabled = true;
    show('customer-map', false);
    show('view-toggle', false);
    show('staff-seats', false);
    const date = input('date').value;
    const slot = select('slot').value;
    if (!date || !slot) {
        message('booking-status', result ?? m.chooseDateTime);
        return;
    }
    message('booking-status', result ?? m.loadingAvailability);
    try {
        const layout = await optionalLayout(plan);
        if (version !== availabilityRequest) return;
        if (!layout && !staff) {
            message('booking-status', result ?? m.noPublishedPlan);
            return;
        }
        const [image, available] = await Promise.all([
            layout ? request(plan + '/image/' + layout.version).then(response => response.blob()) : null,
            request(base + '/availability?' + new URLSearchParams({ date, slotId: slot }))
                .then(response => response.json() as Promise<AvailableTable[]>)
        ]);
        if (version !== availabilityRequest) return;
        const party = partySize();
        const bookable = (place: AvailableTable) => place.available && (place.kind === 'table' ? place.capacity >= party : true);
        const freeBar = available.filter(place => place.kind === 'bar' && place.available).length;
        const hasOption = party > 0 && (available.some(place => place.kind === 'table' && bookable(place)) || freeBar >= party);
        if (layout && image) {
            const planView = mapView === 'plan';
            const plan = planView ? buildPlan(layout.markers, await imageAspect(image), layout.outline ?? null, layout.doors ?? []) : null;
            const anchors = plan ? planAnchors(plan) : null;
            if (version !== availabilityRequest) return;
            const byId = new Map(available.map(place => [place.id, place]));
            const container = el('customer-markers');
            container.replaceChildren();
            for (const marker of layout.markers) {
                const place = marker.tableId === null ? undefined : byId.get(marker.tableId);
                if (!place) continue;
                position(placeButton(container, place), anchors?.get(marker) ?? marker);
            }
            if (plan) drawPlan(svg('published-plan'), plan);
            showImage('published-image', image);
            el('customer-map').classList.toggle('plan-mode', planView);
            show('published-plan', planView);
            button('view-plan').setAttribute('aria-pressed', String(planView));
            button('view-drawing').setAttribute('aria-pressed', String(!planView));
            show('view-toggle', true);
            show('customer-map', true);
            void fitBookingMap();
        } else {
            const container = el('staff-seats');
            container.replaceChildren();
            for (const place of available) placeButton(container, place);
            show('staff-seats', true);
        }
        message('booking-status', result ?? (hasOption ? selectionStatus()
            : m.noFit(party || '?')));
    } catch (error) {
        if (version === availabilityRequest) {
            message('booking-status', error instanceof Error ? error.message : String(error));
        }
    }
}

button('book').onclick = async () => {
    if (!selectionReady() || submitting) return;
    const places = [...selection].sort((a, b) => a.id - b.id);
    const party = partySize();
    const mode = bookingMode;
    const path = reservationPath(mode);
    const token = bookingToken(mode);
    if (!token && !(mode === 'staff' && staffOpen)) {
        message('booking-status', mode === 'staff' ? m.enterStaffToken : m.enterCustomerToken);
        return;
    }
    const slot = select('slot');
    const interval = slot.selectedOptions[0].text;
    const signature = JSON.stringify({
        tableIds: places.map(place => place.id), partySize: party, slotId: Number(slot.value), bookingDate: input('date').value
    });
    if (!pending || pending.signature !== signature || pending.token !== token || pending.path !== path) {
        pending = { signature, token, path, key: crypto.randomUUID() };
    }
    const placeNames = places.map(place => place.label).join(', ');
    const label = m.partyOf(placeNames, party);
    submitting = true;
    button('book').disabled = true;
    try {
        const response = await request(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Idempotency-Key': pending.key },
            body: signature
        }, token);
        const reservation: Reservation = await response.json();
        reservations[mode] = reservations[mode].filter(saved => saved.id !== reservation.id);
        reservations[mode].push({ ...reservation, label, places: placeNames, interval });
        saveReservations(mode);
        pending = null;
        await refreshAvailability(mode === bookingMode ? m.confirmed(label) : undefined);
    } catch (error) {
        if (error instanceof ApiError && error.status < 500) pending = null;
        if (mode === bookingMode) {
            if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
                await refreshAvailability(error.message);
            } else {
                message('booking-status', error instanceof Error ? error.message : String(error));
            }
        }
    } finally {
        submitting = false;
        button('book').disabled = !selectionReady();
    }
};

input('date').onchange = () => void refreshAvailability();
select('slot').onchange = () => void refreshAvailability();
input('party-size').onchange = () => void refreshAvailability();
button('refresh').onclick = () => void refreshAvailability();

async function initializeBooking() {
    try {
        const [restaurant, slots] = await Promise.all([
            request(base).then(response => response.json() as Promise<{ name: string; timezone: string }>),
            request(base + '/slots').then(response => response.json() as Promise<Slot[]>)
        ]);
        message('restaurant', restaurant.name + ' · ' + restaurant.timezone);
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: restaurant.timezone, year: 'numeric', month: '2-digit', day: '2-digit'
        }).formatToParts(new Date());
        const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
        const today = part('year') + '-' + part('month') + '-' + part('day');
        input('date').min = today;
        const tomorrow = new Date(today + 'T00:00:00Z');
        tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
        input('date').value = tomorrow.toISOString().slice(0, 10);
        select('slot').replaceChildren(...slots.map(slot => new Option(
            slot.startsAt.slice(0, 5) + '–' + slot.endsAt.slice(0, 5), String(slot.id))));
        await refreshAvailability();
    } catch (error) {
        message('booking-status', error instanceof Error ? error.message : String(error));
    }
}

button('demo-reset').onclick = async () => {
    if (!confirm(m.confirmReset)) return;
    button('demo-reset').disabled = true;
    try {
        await request(base + '/demo/reset', { method: 'POST' }, input('admin-token').value.trim());
        for (const key of Object.values(storageKeys)) {
            try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
        }
        location.reload();
    } catch (error) {
        button('demo-reset').disabled = false;
        alert(error instanceof ApiError && error.status === 401
            ? m.resetNeedsToken
            : m.resetFailed(error instanceof Error ? error.message : String(error)));
    }
};

/** Switches the UI language and redraws everything that holds translated text. Unsaved edits are kept. */
function relocalize() {
    applyStaticText();
    message('load-draft', staffOpen ? m.reloadFloorPlan : m.openEditor);
    setMarkersHidden(markersHidden);
    renderSuggestionTitle();
    if (!el('tools').hidden) renderSuggestions();
    route();
}

for (const control of document.querySelectorAll<HTMLButtonElement>('button[data-lang]')) {
    control.onclick = () => {
        setLang(control.dataset.lang === 'ja' ? 'ja' : 'en');
        relocalize();
    };
}

window.addEventListener('hashchange', route);
applyStaticText();
message('load-draft', m.openEditor);
setMarkersHidden(false);
renderSuggestionTitle();
route();
void initializeBooking();
void detectStaffAccess();
