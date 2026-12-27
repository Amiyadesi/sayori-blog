interface GardenGraphNode {
	slug: string;
	title: string;
	description: string;
	url: string;
	topicId: string;
	topicTitle: string;
	topicIcon: string;
	accent: string;
	stage: string;
	degree: number;
	lastTended: string;
	updateCount: number;
	neighbors: Array<{ slug: string; title: string; url: string; outward: boolean }>;
}

interface GardenGraphPayload {
	labels: Record<string, string>;
	nodes: GardenGraphNode[];
	edges: Array<[string, string]>;
}

interface ViewNode extends GardenGraphNode {
	x: number;
	y: number;
	radius: number;
}

interface PointerSnapshot {
	clientX: number;
	clientY: number;
	pointerType: string;
}

interface PointerGesture {
	pointerId: number;
	startX: number;
	startY: number;
	originX: number;
	originY: number;
	draggingNode: ViewNode | null;
	moved: boolean;
}

interface PinchGesture {
	pointerIds: [number, number];
	startDistance: number;
	startScale: number;
	anchorWorldX: number;
	anchorWorldY: number;
}

const DATA_ID = "garden-graph-data";
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const MIN_NODE_RADIUS = 5;
const MIN_SCALE = 0.45;
const MAX_SCALE = 3;
const MOVE_THRESHOLD = 6;

function readPayload(): GardenGraphPayload | null {
	const element = document.getElementById(DATA_ID);
	if (!element?.textContent) return null;
	try {
		return JSON.parse(element.textContent) as GardenGraphPayload;
	} catch {
		return null;
	}
}

function setupGraph(): void {
	const canvas = document.querySelector<HTMLCanvasElement>("[data-garden-graph]");
	const stage = document.querySelector<HTMLElement>("[data-garden-map]");
	if (!canvas || !stage) return;
	const payload = readPayload();
	if (!payload || payload.nodes.length === 0) return;

	const context = canvas.getContext("2d");
	if (!context) return;
	if (canvas.dataset.gardenReady === "true") return;
	canvas.dataset.gardenReady = "true";

	const indexBySlug = new Map<string, number>();
	const nodes: ViewNode[] = payload.nodes.map((node, index) => {
		indexBySlug.set(node.slug, index);
		return {
			...node,
			x: 0,
			y: 0,
			radius: Math.max(MIN_NODE_RADIUS, Math.min(13, 5 + Math.sqrt(node.degree) * 1.9)),
		};
	});

	const edges: Array<[number, number]> = [];
	for (const [fromSlug, toSlug] of payload.edges) {
		const from = indexBySlug.get(fromSlug);
		const to = indexBySlug.get(toSlug);
		if (from === undefined || to === undefined || from === to) continue;
		edges.push([from, to]);
	}

	const topicOrder: string[] = [];
	const byTopic = new Map<string, ViewNode[]>();
	for (const node of nodes) {
		if (!byTopic.has(node.topicId)) {
			byTopic.set(node.topicId, []);
			topicOrder.push(node.topicId);
		}
		byTopic.get(node.topicId)!.push(node);
	}

	let scale = 1;
	let offsetX = 0;
	let offsetY = 0;
	let hovered: ViewNode | null = null;
	let keyboardNode: ViewNode | null = null;
	let selected: ViewNode | null = null;
	let gesture: PointerGesture | null = null;
	let pinch: PinchGesture | null = null;
	let activeStage = "all";
	let activeTopic = "all";

	const pointers = new Map<number, PointerSnapshot>();
	const filterPanel = document.querySelector<HTMLElement>("[data-garden-filters]");
	const detailPanel = document.querySelector<HTMLElement>("[data-garden-detail]");
	const detailBody = document.querySelector<HTMLElement>("[data-garden-detail-body]");
	const barPanel = document.querySelector<HTMLElement>("[data-garden-bar]");
	const status = document.querySelector<HTMLElement>("[data-garden-status]");

	// Keep the graph out from under the floating panels so nothing hides behind them.
	const safeRect = () => {
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		const wide = window.matchMedia("(min-width: 1024px)").matches;
		const filterWidth = wide ? (filterPanel?.offsetWidth ?? 260) + 24 : 0;
		const detailWidth =
			wide && selected && detailPanel ? detailPanel.offsetWidth + 24 : 0;
		const topInset = wide ? 24 : (filterPanel?.offsetHeight ?? 140) + 16;
		const bottomInset = wide ? 72 : (barPanel?.offsetHeight ?? 76) + 16;
		const sideInset = wide ? 0 : 18;
		return {
			x: filterWidth + sideInset,
			y: topInset,
			width: Math.max(120, width - filterWidth - detailWidth - sideInset * 2),
			height: Math.max(120, height - topInset - bottomInset),
		};
	};

	const layout = () => {
		const rect = safeRect();
		const centerX = rect.x + rect.width / 2;
		const centerY = rect.y + rect.height / 2;
		const radiusX = rect.width * 0.36;
		const radiusY = rect.height * 0.36;
		const spreadLimit = Math.max(28, Math.min(92, Math.min(rect.width, rect.height) * 0.13));

		topicOrder.forEach((topicId, topicIndex) => {
			const members = byTopic.get(topicId)!;
			const angle = (topicIndex / topicOrder.length) * Math.PI * 2 - Math.PI / 2;
			const clusterX = centerX + Math.cos(angle) * radiusX;
			const clusterY = centerY + Math.sin(angle) * radiusY;
			const spread = Math.min(spreadLimit, 22 + members.length * 6.5);
			members.forEach((node, memberIndex) => {
				const radius = spread * Math.sqrt((memberIndex + 0.5) / members.length);
				const theta = memberIndex * GOLDEN_ANGLE;
				node.x = clusterX + Math.cos(theta) * radius;
				node.y = clusterY + Math.sin(theta) * radius;
			});
		});
	};

	const dimmed = (node: ViewNode) => {
		if (activeStage !== "all" && node.stage !== activeStage) return true;
		if (activeTopic !== "all" && node.topicId !== activeTopic) return true;
		return false;
	};

	// Phones have no legend beside the graph, so each group carries its own name there.
	const drawTopicNames = (width: number, dark: boolean, faded: boolean) => {
		const groups = topicOrder
			.map((topicId) => {
				const members = byTopic.get(topicId)!;
				return {
					title: members[0].topicTitle,
					accent: members[0].accent,
					x: (members.reduce((sum, node) => sum + node.x, 0) / members.length) * scale + offsetX,
					top: Math.min(...members.map((node) => node.y - node.radius)) * scale + offsetY,
					bottom: Math.max(...members.map((node) => node.y + node.radius)) * scale + offsetY,
					muted: members.every(dimmed),
				};
			})
			.sort((a, b) => a.top - b.top);
		const taken: Array<{ x: number; y: number; half: number }> = [];

		context.save();
		context.font = "700 11px system-ui, -apple-system, sans-serif";
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.lineJoin = "round";
		context.lineWidth = 4;
		context.strokeStyle = dark ? "rgba(40, 43, 36, 0.92)" : "rgba(255, 253, 248, 0.92)";
		for (const group of groups) {
			const half = context.measureText(group.title).width / 2 + 4;
			const x = Math.min(width - half, Math.max(half, group.x));
			const free = (y: number) => taken.every((other) => Math.abs(other.y - y) >= 15 || Math.abs(other.x - x) >= other.half + half);
			// Above the group, unless another name is already there.
			const y = free(group.top - 11) ? group.top - 11 : group.bottom + 11;
			taken.push({ x, y, half });
			context.globalAlpha = group.muted ? 0.2 : faded ? 0.45 : 1;
			context.strokeText(group.title, x, y);
			context.fillStyle = group.accent;
			context.fillText(group.title, x, y);
		}
		context.restore();
	};

	const draw = () => {
		const width = canvas.clientWidth;
		const height = canvas.clientHeight;
		context.clearRect(0, 0, width, height);
		context.save();
		context.translate(offsetX, offsetY);
		context.scale(scale, scale);

		const focus = hovered ?? keyboardNode ?? selected;
		const neighbourSlugs = new Set<string>();
		if (focus) {
			for (const [from, to] of edges) {
				if (nodes[from] === focus) neighbourSlugs.add(nodes[to].slug);
				if (nodes[to] === focus) neighbourSlugs.add(nodes[from].slug);
			}
		}
		const dark = document.documentElement.classList.contains("dark");
		const edgeBase = dark ? "196, 199, 185" : "122, 126, 112";

		for (const [from, to] of edges) {
			const a = nodes[from];
			const b = nodes[to];
			const isFocus = focus !== null && (a === focus || b === focus);
			const alpha = focus
				? isFocus
					? 0.5
					: 0.045
				: dimmed(a) || dimmed(b)
					? 0.035
					: 0.1;
			context.strokeStyle = `rgba(${edgeBase}, ${alpha})`;
			context.lineWidth = isFocus ? 1.6 : 0.9;
			context.beginPath();
			context.moveTo(a.x, a.y);
			context.lineTo(b.x, b.y);
			context.stroke();
		}

		for (const node of nodes) {
			const isDim = dimmed(node);
			const isFocus = focus === node;
			const isNeighbour = neighbourSlugs.has(node.slug);
			context.globalAlpha = isDim ? 0.16 : focus && !isFocus && !isNeighbour ? 0.35 : 1;

			context.beginPath();
			context.arc(node.x, node.y, node.radius + (isFocus ? 4 : 0), 0, Math.PI * 2);
			context.fillStyle = node.accent;
			context.fill();
			context.lineWidth = isFocus ? 2.6 : 1.4;
			context.strokeStyle = dark ? "#282b24" : "#fffdf8";
			context.stroke();

			if (selected === node) {
				context.beginPath();
				context.arc(node.x, node.y, node.radius + 8, 0, Math.PI * 2);
				context.lineWidth = 1.2;
				context.strokeStyle = node.accent;
				context.globalAlpha = 0.55;
				context.stroke();
				context.globalAlpha = 1;
			}

			if (keyboardNode === node && document.activeElement === canvas) {
				context.beginPath();
				context.setLineDash([3, 3]);
				context.arc(node.x, node.y, node.radius + 12, 0, Math.PI * 2);
				context.lineWidth = 1.4;
				context.strokeStyle = node.accent;
				context.globalAlpha = 0.9;
				context.stroke();
				context.setLineDash([]);
				context.globalAlpha = 1;
			}
		}

		if (!window.matchMedia("(min-width: 1024px)").matches) {
			context.save();
			context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
			drawTopicNames(width, dark, focus !== null);
			context.restore();
		}

		const labelNode = hovered ?? keyboardNode;
		if (labelNode) {
			context.globalAlpha = 1;
			context.font = "600 12px system-ui, -apple-system, sans-serif";
			context.textAlign = "center";
			context.textBaseline = "bottom";
			const label = labelNode.title.length > 24 ? `${labelNode.title.slice(0, 24)}…` : labelNode.title;
			const labelWidth = context.measureText(label).width;
			const boxY = labelNode.y - labelNode.radius - 30;
			const boxX = labelNode.x - labelWidth / 2 - 8;
			context.fillStyle = dark ? "rgba(233, 232, 222, 0.94)" : "rgba(48, 51, 45, 0.92)";
			context.beginPath();
			context.roundRect(boxX, boxY, labelWidth + 16, 22, 6);
			context.fill();
			context.fillStyle = dark ? "#22241f" : "#fffdf8";
			context.fillText(label, labelNode.x, boxY + 16);
		}

		context.globalAlpha = 1;
		context.restore();
	};

	// Vertical strip of the canvas that no floating panel covers.
	const bandBounds = () => {
		const wide = window.matchMedia("(min-width: 1024px)").matches;
		const top = wide ? 24 : (filterPanel?.offsetHeight ?? 0) + 16;
		const sheet =
			(wide ? 72 : (detailPanel && !detailPanel.hidden ? detailPanel.offsetHeight + 12 : 0)) +
			(wide ? 0 : (barPanel?.offsetHeight ?? 0) + 16);
		return { top, bottom: Math.max(top + 80, canvas.clientHeight - sheet) };
	};

	// Keep a node inside the visible band by shifting the whole map.
	const keepInBand = (node: ViewNode) => {
		const band = bandBounds();
		const screenY = node.y * scale + offsetY;
		if (screenY > band.bottom) offsetY -= screenY - band.bottom;
		const nudged = node.y * scale + offsetY;
		if (nudged < band.top) offsetY += band.top - nudged;
	};

	const keepVisible = (node: ViewNode) => {
		const rect = safeRect();
		const band = bandBounds();
		const desiredMargin = Math.max(20, (node.radius + 14) * scale);
		const marginX = Math.min(desiredMargin, Math.max(8, rect.width / 2 - 4));
		const marginY = Math.min(desiredMargin, Math.max(8, (band.bottom - band.top) / 2 - 4));
		const minX = rect.x + marginX;
		const maxX = rect.x + rect.width - marginX;
		const minY = band.top + marginY;
		const maxY = band.bottom - marginY;
		const screenX = node.x * scale + offsetX;
		const screenY = node.y * scale + offsetY;
		if (screenX < minX) offsetX += minX - screenX;
		if (screenX > maxX) offsetX -= screenX - maxX;
		if (screenY < minY) offsetY += minY - screenY;
		if (screenY > maxY) offsetY -= screenY - maxY;
	};

	const relayout = () => {
		const anchor = selected;
		const before = anchor
			? { x: anchor.x * scale + offsetX, y: anchor.y * scale + offsetY }
			: null;
		layout();
		if (anchor && before) {
			offsetX = before.x - anchor.x * scale;
			offsetY = before.y - anchor.y * scale;
			keepInBand(anchor);
		}
		draw();
	};

	const resize = () => {
		const ratio = window.devicePixelRatio || 1;
		const rect = canvas.getBoundingClientRect();
		const width = Math.max(1, Math.round(rect.width * ratio));
		const height = Math.max(1, Math.round(rect.height * ratio));
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		relayout();
	};

	const toWorld = (clientX: number, clientY: number) => {
		const rect = canvas.getBoundingClientRect();
		return {
			x: (clientX - rect.left - offsetX) / scale,
			y: (clientY - rect.top - offsetY) / scale,
		};
	};

	const pick = (clientX: number, clientY: number): ViewNode | null => {
		const point = toWorld(clientX, clientY);
		let best: ViewNode | null = null;
		let bestDistance = Number.POSITIVE_INFINITY;
		for (const node of nodes) {
			if (dimmed(node)) continue;
			const distance = Math.hypot(node.x - point.x, node.y - point.y);
			if (distance <= node.radius + 8 && distance < bestDistance) {
				best = node;
				bestDistance = distance;
			}
		}
		return best;
	};

	const labels = payload.labels;
	const escapeHtml = (value: string) =>
		value
			.replace(/&/g, "&amp;")
			.replace(/</g, "&lt;")
			.replace(/>/g, "&gt;")
			.replace(/"/g, "&quot;");

	const renderDetail = () => {
		if (!detailPanel || !detailBody) return;
		if (!selected) {
			detailPanel.hidden = true;
			return;
		}
		const node = selected;
		const stageIcon =
			node.stage === "evergreen" ? "🌲" : node.stage === "budding" ? "🌿" : "🌱";
		const stageName = labels[`stage.${node.stage}`] || node.stage;
		const siblingCount = byTopic.get(node.topicId)?.length ?? 0;

		detailBody.innerHTML = `
			<p class="garden-detail__meta">
				<span class="garden-detail__topic"><span aria-hidden="true">${escapeHtml(node.topicIcon)}</span>${escapeHtml(node.topicTitle)}</span>
				<span aria-hidden="true">·</span>
				<span><span aria-hidden="true">${stageIcon}</span> ${escapeHtml(stageName)}</span>
			</p>
			<h2 class="garden-detail__title">${escapeHtml(node.title)}</h2>
			${node.description ? `<p class="garden-detail__desc">${escapeHtml(node.description)}</p>` : ""}
			<p class="garden-detail__facts">
				<span>${escapeHtml(labels.tended)} ${escapeHtml(node.lastTended)}</span>
				${node.updateCount > 0 ? `<span>${escapeHtml(labels.revisions.replace("{count}", String(node.updateCount)))}</span>` : ""}
				<span>${escapeHtml(labels.linksCount.replace("{count}", String(node.degree)))}</span>
			</p>
			<a class="garden-detail__open" href="${escapeHtml(node.url)}">${escapeHtml(labels.open)}<span aria-hidden="true"> →</span></a>
			${
				node.neighbors.length
					? `<div class="garden-detail__links">
						<h3>${escapeHtml(labels.related)}</h3>
						<ul>${node.neighbors
							.slice(0, 12)
							.map(
								(item) =>
									`<li><button type="button" data-jump="${escapeHtml(item.slug)}"><span aria-hidden="true">${item.outward ? "↗" : "↘"}</span>${escapeHtml(item.title)}</button></li>`,
							)
							.join("")}</ul>
					</div>`
					: ""
			}
			<p class="garden-detail__siblings">${escapeHtml(labels.siblings.replace("{count}", String(siblingCount)))}</p>
		`;
		detailPanel.hidden = false;
	};

	const announce = (node: ViewNode | null) => {
		if (!status) return;
		if (!node) {
			status.textContent = "";
			return;
		}
		const stageName = labels[`stage.${node.stage}`] || node.stage;
		status.textContent = [
			node.title,
			node.topicTitle,
			stageName,
			labels.linksCount.replace("{count}", String(node.degree)),
		]
			.filter(Boolean)
			.join(" · ");
	};

	const select = (node: ViewNode | null, options: { center?: boolean } = {}) => {
		selected = node;
		renderDetail();
		relayout();
		if (node && options.center) {
			const rect = safeRect();
			const band = bandBounds();
			offsetX = rect.x + rect.width / 2 - node.x * scale;
			offsetY = (band.top + band.bottom) / 2 - node.y * scale;
			draw();
		}
	};

	const visibleNodes = () => nodes.filter((node) => !dimmed(node));

	const setKeyboardNode = (
		node: ViewNode | null,
		options: { reveal?: boolean; announce?: boolean } = {},
	) => {
		keyboardNode = node;
		hovered = null;
		if (node && options.reveal !== false) keepVisible(node);
		if (options.announce !== false) announce(node);
		draw();
	};

	const nearestInDirection = (
		from: ViewNode,
		directionX: number,
		directionY: number,
	): ViewNode | null => {
		let best: ViewNode | null = null;
		let bestScore = Number.POSITIVE_INFINITY;
		for (const candidate of visibleNodes()) {
			if (candidate === from) continue;
			const dx = candidate.x - from.x;
			const dy = candidate.y - from.y;
			const forward = dx * directionX + dy * directionY;
			if (forward <= 0) continue;
			const cross = Math.abs(dx * directionY - dy * directionX);
			const distance = Math.hypot(dx, dy);
			const score = distance * (1 + (cross / Math.max(forward, 1)) * 1.8);
			if (score < bestScore) {
				best = candidate;
				bestScore = score;
			}
		}
		return best;
	};

	const clampScale = (value: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));

	const zoomAt = (clientX: number, clientY: number, nextScale: number) => {
		const rect = canvas.getBoundingClientRect();
		const localX = clientX - rect.left;
		const localY = clientY - rect.top;
		const world = toWorld(clientX, clientY);
		scale = clampScale(nextScale);
		offsetX = localX - world.x * scale;
		offsetY = localY - world.y * scale;
		draw();
	};

	const zoomAroundKeyboardNode = (factor: number) => {
		const rect = canvas.getBoundingClientRect();
		const node = keyboardNode ?? selected;
		const clientX = node ? rect.left + node.x * scale + offsetX : rect.left + rect.width / 2;
		const clientY = node ? rect.top + node.y * scale + offsetY : rect.top + rect.height / 2;
		zoomAt(clientX, clientY, scale * factor);
		if (node) keepVisible(node);
		draw();
	};

	const pointerPair = (): [[number, PointerSnapshot], [number, PointerSnapshot]] | null => {
		const entries = [...pointers.entries()];
		if (entries.length < 2) return null;
		return [entries[0], entries[1]];
	};

	const beginPinch = () => {
		const pair = pointerPair();
		if (!pair) {
			pinch = null;
			return;
		}
		const [[firstId, first], [secondId, second]] = pair;
		const midpointX = (first.clientX + second.clientX) / 2;
		const midpointY = (first.clientY + second.clientY) / 2;
		const anchor = toWorld(midpointX, midpointY);
		pinch = {
			pointerIds: [firstId, secondId],
			startDistance: Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY)),
			startScale: scale,
			anchorWorldX: anchor.x,
			anchorWorldY: anchor.y,
		};
		gesture = null;
	};

	const rebaseRemainingPointer = () => {
		const remaining = pointers.entries().next().value as [number, PointerSnapshot] | undefined;
		if (!remaining) {
			gesture = null;
			return;
		}
		const [pointerId, pointer] = remaining;
		gesture = {
			pointerId,
			startX: pointer.clientX,
			startY: pointer.clientY,
			originX: offsetX,
			originY: offsetY,
			draggingNode: null,
			moved: true,
		};
	};

	const finishPointer = (event: PointerEvent, activate: boolean) => {
		const wasPinching = pinch !== null;
		const pointerGesture = gesture?.pointerId === event.pointerId ? gesture : null;
		const shouldActivate = activate && !wasPinching && pointerGesture !== null && !pointerGesture.moved;
		pointers.delete(event.pointerId);
		if (canvas.hasPointerCapture(event.pointerId)) {
			canvas.releasePointerCapture(event.pointerId);
		}

		if (shouldActivate) {
			const node = pick(event.clientX, event.clientY);
			select(node);
			if (document.activeElement === canvas) setKeyboardNode(node, { reveal: false });
		}

		if (pointers.size >= 2) {
			beginPinch();
		} else {
			pinch = null;
			rebaseRemainingPointer();
		}
		canvas.style.cursor = hovered ? "pointer" : "grab";
	};

	canvas.addEventListener("pointerdown", (event) => {
		if (event.pointerType === "mouse" && event.button !== 0) return;
		if (event.pointerType !== "touch") canvas.focus({ preventScroll: true });
		canvas.setPointerCapture(event.pointerId);
		pointers.set(event.pointerId, {
			clientX: event.clientX,
			clientY: event.clientY,
			pointerType: event.pointerType,
		});

		if (pointers.size >= 2) {
			beginPinch();
			canvas.style.cursor = "grabbing";
			return;
		}

		const node = pick(event.clientX, event.clientY);
		gesture = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			originX: offsetX,
			originY: offsetY,
			draggingNode: event.pointerType === "mouse" ? node : null,
			moved: false,
		};
		if (event.pointerType !== "mouse") hovered = null;
		canvas.style.cursor = "grabbing";
	});

	canvas.addEventListener("pointermove", (event) => {
		const active = pointers.get(event.pointerId);
		if (!active) {
			if (event.pointerType !== "mouse" || event.buttons !== 0) return;
			const node = pick(event.clientX, event.clientY);
			if (node !== hovered) {
				hovered = node;
				canvas.style.cursor = node ? "pointer" : "grab";
				draw();
			}
			return;
		}

		pointers.set(event.pointerId, {
			clientX: event.clientX,
			clientY: event.clientY,
			pointerType: active.pointerType,
		});

		if (pointers.size >= 2) {
			const pair = pointerPair();
			if (!pair) return;
			const [[firstId, first], [secondId, second]] = pair;
			if (!pinch || pinch.pointerIds[0] !== firstId || pinch.pointerIds[1] !== secondId) beginPinch();
			if (!pinch) return;
			const midpointX = (first.clientX + second.clientX) / 2;
			const midpointY = (first.clientY + second.clientY) / 2;
			const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
			const rect = canvas.getBoundingClientRect();
			const nextScale = clampScale(pinch.startScale * (distance / pinch.startDistance));
			scale = nextScale;
			offsetX = midpointX - rect.left - pinch.anchorWorldX * scale;
			offsetY = midpointY - rect.top - pinch.anchorWorldY * scale;
			draw();
			return;
		}

		if (!gesture || gesture.pointerId !== event.pointerId) return;
		const deltaX = event.clientX - gesture.startX;
		const deltaY = event.clientY - gesture.startY;
		if (!gesture.moved && Math.hypot(deltaX, deltaY) >= MOVE_THRESHOLD) gesture.moved = true;
		if (!gesture.moved) return;

		if (gesture.draggingNode) {
			const point = toWorld(event.clientX, event.clientY);
			gesture.draggingNode.x = point.x;
			gesture.draggingNode.y = point.y;
		} else {
			offsetX = gesture.originX + deltaX;
			offsetY = gesture.originY + deltaY;
		}
		draw();
	});

	canvas.addEventListener("pointerup", (event) => finishPointer(event, true));
	canvas.addEventListener("pointercancel", (event) => finishPointer(event, false));
	canvas.addEventListener("lostpointercapture", (event) => {
		if (!pointers.has(event.pointerId)) return;
		finishPointer(event, false);
	});

	canvas.addEventListener("dblclick", (event) => {
		const node = pick(event.clientX, event.clientY);
		if (node) window.location.href = node.url;
	});

	canvas.addEventListener("pointerleave", (event) => {
		if (event.pointerType !== "mouse" || pointers.has(event.pointerId)) return;
		if (hovered) {
			hovered = null;
			draw();
		}
	});

	canvas.addEventListener(
		"wheel",
		(event) => {
			event.preventDefault();
			zoomAt(event.clientX, event.clientY, scale * (event.deltaY > 0 ? 0.9 : 1.1));
		},
		{ passive: false },
	);

	canvas.addEventListener("focus", () => {
		const visible = visibleNodes();
		const initial = selected && !dimmed(selected) ? selected : (keyboardNode ?? visible[0] ?? null);
		setKeyboardNode(initial, { reveal: false });
	});

	canvas.addEventListener("blur", () => {
		keyboardNode = null;
		draw();
	});

	canvas.addEventListener("keydown", (event) => {
		const directions: Record<string, [number, number]> = {
			ArrowLeft: [-1, 0],
			ArrowRight: [1, 0],
			ArrowUp: [0, -1],
			ArrowDown: [0, 1],
		};
		const direction = directions[event.key];
		if (direction) {
			event.preventDefault();
			const visible = visibleNodes();
			const current = keyboardNode && !dimmed(keyboardNode) ? keyboardNode : (visible[0] ?? null);
			if (!current) return;
			const next = keyboardNode ? nearestInDirection(current, direction[0], direction[1]) : current;
			setKeyboardNode(next ?? current);
			return;
		}

		if (event.key === "Home" || event.key === "End") {
			event.preventDefault();
			const visible = visibleNodes();
			const next = event.key === "Home" ? visible[0] : visible.at(-1);
			setKeyboardNode(next ?? null);
			return;
		}

		if (event.key === " " || event.key === "Spacebar") {
			event.preventDefault();
			if (keyboardNode) select(keyboardNode, { center: false });
			return;
		}

		if (event.key === "Enter") {
			event.preventDefault();
			const node = keyboardNode ?? selected;
			if (node) window.location.href = node.url;
			return;
		}

		if (event.key === "+" || event.key === "=") {
			event.preventDefault();
			zoomAroundKeyboardNode(1.15);
			return;
		}

		if (event.key === "-" || event.key === "_") {
			event.preventDefault();
			zoomAroundKeyboardNode(1 / 1.15);
			return;
		}

		if (event.key === "0") {
			event.preventDefault();
			scale = 1;
			offsetX = 0;
			offsetY = 0;
			layout();
			if (keyboardNode) keepVisible(keyboardNode);
			draw();
			return;
		}

		if (event.key === "Escape" && selected) {
			event.preventDefault();
			select(null);
		}
	});

	const stageChips = [
		...(filterPanel ?? document).querySelectorAll<HTMLButtonElement>("[data-garden-stage]"),
	];
	const topicChips = [
		...(filterPanel ?? document).querySelectorAll<HTMLButtonElement>("[data-garden-topic]"),
	];

	const reconcileKeyboardNode = () => {
		if (document.activeElement !== canvas) return;
		if (keyboardNode && !dimmed(keyboardNode)) {
			announce(keyboardNode);
			return;
		}
		setKeyboardNode(visibleNodes()[0] ?? null);
	};

	document.querySelector("[data-garden-graph-reset]")?.addEventListener("click", () => {
		scale = 1;
		offsetX = 0;
		offsetY = 0;
		activeStage = "all";
		activeTopic = "all";
		stageChips.forEach((chip) => {
			chip.setAttribute("aria-pressed", String(chip.dataset.gardenStage === "all"));
		});
		topicChips.forEach((chip) => {
			chip.setAttribute("aria-pressed", "false");
		});
		select(null);
		layout();
		reconcileKeyboardNode();
		draw();
	});

	document.querySelector("[data-garden-detail-close]")?.addEventListener("click", () => {
		select(null);
		canvas.focus({ preventScroll: true });
	});

	detailBody?.addEventListener("click", (event) => {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const jump = target.closest<HTMLElement>("[data-jump]");
		if (!jump) return;
		const index = indexBySlug.get(jump.dataset.jump || "");
		if (index === undefined) return;
		const node = nodes[index];
		select(node, { center: true });
		if (document.activeElement === canvas) setKeyboardNode(node, { reveal: false });
	});

	stageChips.forEach((chip) => {
		chip.addEventListener("click", () => {
			activeStage = chip.dataset.gardenStage || "all";
			stageChips.forEach((item) => {
				item.setAttribute("aria-pressed", String(item === chip));
			});
			if (selected && dimmed(selected)) select(null);
			reconcileKeyboardNode();
			draw();
		});
	});

	topicChips.forEach((chip) => {
		chip.addEventListener("click", () => {
			const next = chip.dataset.gardenTopic || "all";
			activeTopic = activeTopic === next ? "all" : next;
			topicChips.forEach((item) => {
				item.setAttribute("aria-pressed", String(item.dataset.gardenTopic === activeTopic));
			});
			if (selected && dimmed(selected)) select(null);
			reconcileKeyboardNode();
			draw();
		});
	});

	document.addEventListener("keydown", (event) => {
		if (event.key !== "Escape" || !selected || document.activeElement === canvas) return;
		select(null);
	});

	new ResizeObserver(() => resize()).observe(canvas);
	window.addEventListener("resize", resize);
	resize();

	// Deep link: /garden/#topic-server-selfhost preselects a greenhouse.
	const hash = window.location.hash;
	if (hash.startsWith("#topic-")) {
		const wanted = hash.slice("#topic-".length);
		const chip = document.querySelector<HTMLButtonElement>(`[data-garden-topic="${CSS.escape(wanted)}"]`);
		chip?.click();
	}
}

setupGraph();
document.addEventListener("astro:page-load", setupGraph);

export {};
