const MOBILE_GARDEN_QUERY = "(max-width: 1023px)";

function setupGardenPanels(): void {
	const panel = document.querySelector<HTMLElement>("[data-garden-filters]");
	const toggle = panel?.querySelector<HTMLButtonElement>("[data-garden-filters-toggle]");
	const body = panel?.querySelector<HTMLElement>("[data-garden-filters-body]");
	const detail = document.querySelector<HTMLElement>("[data-garden-detail]");
	const detailClose = document.querySelector<HTMLButtonElement>("[data-garden-detail-close]");
	const canvas = document.querySelector<HTMLCanvasElement>("[data-garden-graph]");
	if (!panel || !toggle || !body || !detail || !canvas) return;
	if (panel.dataset.gardenPanelsReady === "true") return;
	panel.dataset.gardenPanelsReady = "true";

	const media = window.matchMedia(MOBILE_GARDEN_QUERY);
	const controller = new AbortController();
	const { signal } = controller;
	const notifyLayout = () => {
		window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
	};

	const setOpen = (open: boolean) => {
		const expanded = media.matches ? open : true;
		panel.setAttribute("data-garden-filters-open", String(expanded));
		toggle.setAttribute("aria-expanded", String(expanded));
		toggle.setAttribute(
			"aria-label",
			expanded
				? toggle.dataset.closeLabel || ""
				: toggle.dataset.openLabel || "",
		);
		const collapsed = media.matches && !expanded;
		body.toggleAttribute("inert", collapsed);
		body.setAttribute("aria-hidden", String(collapsed));
		notifyLayout();
	};

	const syncBreakpoint = () => setOpen(!media.matches);

	toggle.addEventListener(
		"click",
		() => {
			const nextOpen = toggle.getAttribute("aria-expanded") !== "true";
			if (media.matches && nextOpen && !detail.hidden) detailClose?.click();
			setOpen(nextOpen);
		},
		{ signal },
	);

	panel.addEventListener(
		"click",
		(event) => {
			if (!media.matches) return;
			const target = event.target;
			if (!(target instanceof Element)) return;
			if (!target.closest("[data-garden-stage], [data-garden-topic]")) return;
			setOpen(false);
			canvas.focus({ preventScroll: true });
		},
		{ signal },
	);

	media.addEventListener("change", syncBreakpoint, { signal });

	const detailObserver = new MutationObserver(() => {
		if (media.matches && !detail.hidden) setOpen(false);
		notifyLayout();
	});
	detailObserver.observe(detail, { attributes: true, attributeFilter: ["hidden"] });

	const sizeObserver = new ResizeObserver(notifyLayout);
	sizeObserver.observe(panel);
	sizeObserver.observe(detail);

	document.addEventListener(
		"astro:before-swap",
		() => {
			controller.abort();
			detailObserver.disconnect();
			sizeObserver.disconnect();
		},
		{ once: true },
	);

	syncBreakpoint();
}

setupGardenPanels();
document.addEventListener("astro:page-load", setupGardenPanels);

export {};
