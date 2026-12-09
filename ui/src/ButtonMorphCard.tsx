/* eslint-disable */
// Button Morph Card — Originkit

// Delivered by Originkit · stack: nextjs
"use client";

const RenderTarget = {
  current: () => "preview",
  hasRestrictions: () => false,
  canvas: "canvas",
  export: "export",
  preview: "preview",
  thumbnail: "thumbnail",
};

// Delivered by Originkit · stack: framer
// Paste into a Framer code component. Property controls included.
import * as React from "react"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
/**
 * Button Morph Card
 *
 * A trigger pill that grows into a card and shrinks back: one container
 * interpolates its box (position, width, height, radius, fill) between the
 * pill and the card, the label glides from the pill's centre to the card's
 * title slot at a constant size, and the card body is clipped inside the box
 * and fades in/out with a blur. Connect any card to the Card slot; empty, a
 * built-in release card or confirm dialog is drawn.
 *
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 1200
 * @framerIntrinsicHeight 800
 */

/** Tuning values. Stripped at publish; the tuned values are baked in here. */
const ADVANCED_DEFAULTS = {
    hover: 50,
    grain: 0,
    vignette: 0,
    startDelay: 330,
    holdMs: 2600,
    closeMs: 200,
    restMs: 1300,
    openX1: 22,
    openY1: 100,
    openX2: 36,
    openY2: 100,
    closeX1: 65,
    closeY1: 0,
    closeX2: 35,
    closeY2: 100,
    bodyStart: 35,
    blurPx: 6,
    bodyScale: 92,
    labelLead: 50,
    pillHeight: 46,
    pillPadX: 19,
    centerY: 49,
    cardPad: 35,
    titleY: 48,
    routeProgress: 50,
    rollMs: 600,
    tiltDeg: 3,
    magnet: 8,
    glow: 7,
    borderColor: "#2C3038",
    borderWidth: 1,
    mutedColor: "#998989",
    dashColor: "#7A6A69",
    closeFill: "#45484B",
    closeIcon: "#B9B5B5",
    statusColor: "#3CC65A",
    dangerColor: "#B94C49",
}

// ── moved controls (builder) ──
/**
 * Controls moved in the builder: into Advanced, out of it, or into groups of
 * their own. The code reads each one where it was first written, so the props
 * are put back in that shape before anything reads them.
 */
const MOVED_CONTROLS: { into: Record<string, string>; out: Record<string, string> } = {"into":{},"out":{"hover":"advanced"}}
const GROUP_FALLBACKS: Record<string, any> = { advanced: ADVANCED_DEFAULTS }
function withMovedControls(props: any): any {
    const out = { ...props }
    for (const [k, g] of Object.entries(MOVED_CONTROLS.into)) out[k] = props?.[g]?.[k] ?? GROUP_FALLBACKS[g]?.[k]
    for (const [k, g] of Object.entries(MOVED_CONTROLS.out)) {
        if (out[k] !== undefined) out[g] = { ...(out[g] ?? {}), [k]: out[k] }
    }
    return out
}
// ── /moved controls ──

const RELEASE = { w: 587, h: 403 }
const CONFIRM = { w: 565, h: 272 }
const ROUTE = { ax: 47, ay: 178, cx: 293.5, cy: 178, bx: 540, by: 178 }
const STAGES = [ROUTE.ax, ROUTE.cx, ROUTE.bx]
const ROUTE_D = `M${ROUTE.ax} ${ROUTE.ay} Q${ROUTE.cx} ${ROUTE.cy} ${ROUTE.bx} ${ROUTE.by}`
const COLUMN = Array.from({ length: 20 }, (_, i) => i)
const REF_SIZE = 516
const GRAIN_URL = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
function smoothstep(a: number, b: number, x: number) {
    if (a === b) return x >= b ? 1 : 0
    const t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
}
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
    x1 = clamp(x1, 0, 1)
    x2 = clamp(x2, 0, 1)
    const cx = 3 * x1,
        bx = 3 * (x2 - x1) - cx,
        ax = 1 - cx - bx
    const cy = 3 * y1,
        by = 3 * (y2 - y1) - cy,
        ay = 1 - cy - by
    const sx = (t: number) => ((ax * t + bx) * t + cx) * t
    const sy = (t: number) => ((ay * t + by) * t + cy) * t
    const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
    return (x: number) => {
        if (x <= 0) return 0
        if (x >= 1) return 1
        let t = x
        for (let i = 0; i < 8; i++) {
            const err = sx(t) - x
            if (Math.abs(err) < 1e-5 && t >= 0 && t <= 1) return sy(t)
            const d = dx(t)
            if (Math.abs(d) < 1e-6) break
            t -= err / d
        }
        let lo = 0,
            hi = 1
        t = x
        for (let i = 0; i < 40; i++) {
            const v = sx(t)
            if (Math.abs(v - x) < 1e-5) break
            if (v < x) lo = t
            else hi = t
            t = (lo + hi) / 2
        }
        return sy(t)
    }
}

const COLOR_CACHE = new Map<string, number[]>()
function parseColor(c: string): number[] {
    const key = String(c || "")
    const hit = COLOR_CACHE.get(key)
    if (hit) return hit
    let out = [0, 0, 0, 1]
    const s = key.trim()
    if (s.startsWith("#")) {
        let h = s.slice(1)
        if (h.length === 3 || h.length === 4) h = h.split("").map((ch) => ch + ch).join("")
        const n = (i: number) => parseInt(h.slice(i, i + 2), 16)
        if (h.length >= 6) out = [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]
    } else {
        const m = s.match(/[\d.]+/g)
        if (m && m.length >= 3) out = [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1]
    }
    COLOR_CACHE.set(key, out)
    return out
}
/** Placement: X / Y Offset as a share of the frame, moving the pill and card only. */
const DEFAULT_PLACEMENT = { x: 0, y: 0 }

/** One named slot per icon, so an upload replaces only the icon it is named for. */
const DEFAULT_ICONS = {
    marker: undefined as any,
    markerY: 0,
    regions: undefined as any,
    regionsY: 0,
    close: undefined as any,
    closeY: 0,
    tint: true,
}

/** Words on the built-in Release card. */
const DEFAULT_RELEASE_TEXT = {
    project: "originkit-web",
    commit: "main · 8f3c2a1",
    stage1: "Build",
    stage1Note: "0:42",
    stage2: "Checks",
    stage2Note: "14 of 21 passed",
    stage3: "Live",
    stage3Note: "Queued",
    status: "Checks running",
    countLabel: "Live in",
    count: 36,
    countUnit: "sec",
    regions: "3 regions",
    tag: "PR #418",
}

/** Words on the built-in Confirm card. */
const DEFAULT_CONFIRM_TEXT = {
    message: ["Every deployment and preview URL goes with", "it. This cannot be undone."],
    cancel: "Keep it",
    confirm: "Delete",
}

/**
 * Size and weight of each kind of text on the built-in cards, one panel group
 * per role (repoFont, stepFont ...). Sizes are px at the default Size (516)
 * and scale with it, as the label does. Weights are strings because the panel
 * drops numeric Enum options.
 */
const DEFAULT_TEXT_FONTS = {
    repo: { size: 19, weight: "500" },
    step: { size: 21, weight: "600" },
    note: { size: 18, weight: "400" },
    status: { size: 19, weight: "600" },
    count: { size: 25, weight: "600" },
    regions: { size: 19, weight: "500" },
    tag: { size: 27, weight: "700" },
    message: { size: 22, weight: "400" },
    cancel: { size: 22, weight: "500" },
    confirm: { size: 22, weight: "400" },
}
type TextRole = keyof typeof DEFAULT_TEXT_FONTS
const WEIGHTS = ["100", "200", "300", "400", "500", "600", "700", "800", "900"]
const WEIGHT_TITLES = ["Thin", "Extra Light", "Light", "Regular", "Medium", "Semibold", "Bold", "Extra Bold", "Black"]
const wt = (v: any) => clamp(Number(v) || 400, 100, 900)

function mixColor(a: string, b: string, t: number) {
    const A = parseColor(a),
        B = parseColor(b)
    return `rgba(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))},${lerp(A[3], B[3], t).toFixed(3)})`
}

function localPoint(e: any, root: HTMLElement | null) {
    let x = e.nativeEvent.offsetX
    let y = e.nativeEvent.offsetY
    let el: any = e.target
    while (el && el !== root) {
        if (el instanceof HTMLElement) {
            x += el.offsetLeft
            y += el.offsetTop
            el = el.offsetParent
        } else {
            el = el.parentElement
        }
    }
    return { x, y }
}

const IMG_STATE = new Map<string, "ok" | "err">()
function useLoaded(src?: string) {
    const [, force] = useState(0)
    useEffect(() => {
        if (!src || IMG_STATE.has(src)) return
        let live = true
        const im = new Image()
        im.onload = () => {
            IMG_STATE.set(src, "ok")
            if (live) force((n) => n + 1)
        }
        im.onerror = () => {
            IMG_STATE.set(src, "err")
            if (live) force((n) => n + 1)
        }
        im.src = src
        return () => {
            live = false
        }
    }, [src])
    return !!src && IMG_STATE.get(src) === "ok"
}

// An image control's value is a URL string or a { src } object.
const imageOf = (v: any): string | undefined => (typeof v === "string" ? v : v?.src) || undefined

function Pic(props: any) {
    const { img, tint, color, w, h, children } = props
    const src: string | undefined = img?.src
    // Spans the icon's own slack in its box: -250 bottom edge flush, 250 top edge flush, 0 centred.
    const pos = `50% ${50 - ((img?.offsetY ?? 0) / 250) * 50}%`
    const ok = useLoaded(src)
    if (src && ok) {
        if (tint) {
            const url = `url("${src}")`
            return (
                <div
                    style={{
                        width: w,
                        height: h,
                        backgroundColor: color,
                        WebkitMaskImage: url,
                        maskImage: url,
                        WebkitMaskSize: "contain",
                        maskSize: "contain",
                        WebkitMaskRepeat: "no-repeat",
                        maskRepeat: "no-repeat",
                        WebkitMaskPosition: pos,
                        maskPosition: pos,
                    }}
                />
            )
        }
        return <img src={src} alt="" draggable={false} style={{ width: w, height: h, objectFit: "contain", objectPosition: pos, display: "block" }} />
    }
    return <>{children}</>
}

function CloseGlyph({ size, color }: any) {
    return (
        <svg width={size} height={size} viewBox="0 0 14 14" fill="none" style={{ display: "block" }}>
            <path d="M2 2L12 12M12 2L2 12" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
        </svg>
    )
}

function Txt(props: any) {
    const { x, y, u, align = "left", size, weight = 400, color, tracking = 0, ff, children } = props
    const tx = align === "center" ? "-50%" : align === "right" ? "-100%" : "0"
    return (
        <div
            style={{
                position: "absolute",
                left: x * u,
                top: y * u,
                transform: `translate(${tx}, -50%)`,
                fontFamily: ff,
                fontSize: size * u,
                fontWeight: weight,
                color,
                letterSpacing: `${tracking}em`,
                lineHeight: 1,
                whiteSpace: "nowrap",
            }}
        >
            {children}
        </div>
    )
}

const BUTTON_RESET: React.CSSProperties = {
    border: "none",
    padding: 0,
    margin: 0,
    background: "transparent",
    appearance: "none",
    cursor: "pointer",
    display: "grid",
    placeItems: "center",
    position: "absolute",
}

function details(rollP: number, adv: any, target: number[]) {
    const r = easeOutCubic(clamp(rollP, 0, 1))
    // Each digit rolls over 1/1.2 of the roll, staggered so the LAST one lands
    // exactly at rollP = 1. A fixed 0.2 step per digit left a third digit at
    // 0.8 of its roll when the roll stopped: parked 0.08 of a slot high, and
    // still mid-swing. One and two digits keep their 0.2 step, as before.
    const step = 0.2 / Math.max(1, target.length - 1)
    const digits = target.map((d, i) => d + 10 * (1 - easeOutCubic(clamp(rollP * 1.2 - i * step, 0, 1))))
    const prog = clamp(adv.routeProgress, 0, 100) * r
    const t = prog / 100
    const x = (1 - t) * (1 - t) * ROUTE.ax + 2 * (1 - t) * t * ROUTE.cx + t * t * ROUTE.bx
    const y = (1 - t) * (1 - t) * ROUTE.ay + 2 * (1 - t) * t * ROUTE.cy + t * t * ROUTE.by
    const dx = 2 * (1 - t) * (ROUTE.cx - ROUTE.ax) + 2 * t * (ROUTE.bx - ROUTE.cx)
    const dy = 2 * (1 - t) * (ROUTE.cy - ROUTE.ay) + 2 * t * (ROUTE.by - ROUTE.cy)
    return { digits, prog, x, y, ang: Math.atan2(dy, dx) }
}

function ReleaseBody(props: any) {
    const { u, ff, c, adv, pic, tint, t, ty, digits, init, digitRefs, solidRef, markerRef, onClose } = props
    // Stages the run has reached at rest: filled; the rest hollow.
    const reached = (x: number) => (x - ROUTE.ax) / (ROUTE.bx - ROUTE.ax) <= clamp(adv.routeProgress, 0, 100) / 100 + 0.001
    return (
        <>
            <svg
                width={RELEASE.w * u}
                height={RELEASE.h * u}
                viewBox={`0 0 ${RELEASE.w} ${RELEASE.h}`}
                style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}
            >
                <path d={ROUTE_D} fill="none" stroke={adv.dashColor} strokeWidth={3} strokeDasharray="2 7" strokeLinecap="round" />
                <path ref={solidRef} d={ROUTE_D} fill="none" stroke={c.text} strokeWidth={3} strokeLinecap="round" pathLength={100} strokeDasharray={`${init.prog} 100`} />
                {STAGES.map((x, i) =>
                    reached(x) ? (
                        <circle key={i} cx={x} cy={ROUTE.ay} r={6} fill={c.text} />
                    ) : (
                        <circle key={i} cx={x} cy={ROUTE.ay} r={6} fill={c.card} stroke={adv.dashColor} strokeWidth={2.5} />
                    ),
                )}
            </svg>
            <button
                aria-label="Close"
                onClick={onClose}
                style={{
                    ...BUTTON_RESET,
                    left: (542 - 21.5) * u,
                    top: (44 - 21.5) * u,
                    width: 43 * u,
                    height: 43 * u,
                    borderRadius: "50%",
                    background: adv.closeFill,
                }}
            >
                <Pic img={pic("close")} tint={tint} color={adv.closeIcon} w={14 * u} h={14 * u}>
                    <CloseGlyph size={14 * u} color={adv.closeIcon} />
                </Pic>
            </button>
            <Txt x={35} y={104} u={u} ff={ff} size={ty.repo.size} weight={wt(ty.repo.weight)} color={adv.mutedColor}>{t.project}</Txt>
            <Txt x={552} y={104} u={u} ff={ff} size={ty.repo.size} weight={wt(ty.repo.weight)} color={adv.mutedColor} tracking={0.02} align="right">{t.commit}</Txt>
            <div
                ref={markerRef}
                style={{
                    position: "absolute",
                    left: init.x * u,
                    top: init.y * u,
                    width: 22 * u,
                    height: 22 * u,
                    transform: `translate(-50%, -50%) rotate(${init.ang}rad)`,
                    pointerEvents: "none",
                }}
            >
                {pic("marker") ? (
                    // An uploaded marker sits on a card-coloured disc, as the built-in ring does, so the
                    // progress line and the stage dot it passes over never show through the icon.
                    <>
                        <svg width={22 * u} height={22 * u} viewBox="0 0 22 22" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
                            <circle cx={11} cy={11} r={12} fill={c.card} />
                            <circle cx={11} cy={11} r={12} fill={c.text} opacity={0.18} />
                        </svg>
                        <div style={{ position: "absolute", left: 4 * u, top: 4 * u }}>
                            <Pic img={pic("marker")} tint={tint} color={c.text} w={14 * u} h={14 * u} />
                        </div>
                    </>
                ) : (
                    <svg width={22 * u} height={22 * u} viewBox="0 0 22 22" style={{ display: "block", overflow: "visible" }}>
                        <circle cx={11} cy={11} r={10} fill={c.text} opacity={0.18} />
                        <circle cx={11} cy={11} r={5.5} fill={c.card} stroke={c.text} strokeWidth={3} />
                    </svg>
                )}
            </div>
            <Txt x={35} y={222} u={u} ff={ff} size={ty.step.size} weight={wt(ty.step.weight)} color={c.text}>{t.stage1}</Txt>
            <Txt x={293.5} y={222} u={u} ff={ff} size={ty.step.size} weight={wt(ty.step.weight)} color={c.text} align="center">{t.stage2}</Txt>
            <Txt x={552} y={222} u={u} ff={ff} size={ty.step.size} weight={wt(ty.step.weight)} color={adv.mutedColor} align="right">{t.stage3}</Txt>
            <Txt x={35} y={250} u={u} ff={ff} size={ty.note.size} weight={wt(ty.note.weight)} color={adv.mutedColor}>{t.stage1Note}</Txt>
            <Txt x={293.5} y={250} u={u} ff={ff} size={ty.note.size} weight={wt(ty.note.weight)} color={adv.mutedColor} align="center">{t.stage2Note}</Txt>
            <Txt x={552} y={250} u={u} ff={ff} size={ty.note.size} weight={wt(ty.note.weight)} color={adv.mutedColor} align="right">{t.stage3Note}</Txt>
            <div
                style={{
                    position: "absolute",
                    left: 35 * u,
                    top: 311 * u - 4 * u,
                    width: 8 * u,
                    height: 8 * u,
                    borderRadius: "50%",
                    background: adv.statusColor,
                }}
            />
            <Txt x={49} y={311} u={u} ff={ff} size={ty.status.size} weight={wt(ty.status.weight)} color={adv.statusColor}>{t.status}</Txt>
            <div
                style={{
                    position: "absolute",
                    left: 35 * u,
                    top: 351 * u,
                    transform: "translateY(-50%)",
                    fontFamily: ff,
                    fontSize: ty.count.size * u,
                    fontWeight: wt(ty.count.weight),
                    color: c.text,
                    lineHeight: "1.15em",
                    whiteSpace: "nowrap",
                    display: "flex",
                }}
            >
                <span>{t.countLabel}&nbsp;</span>
                {digits.map((_: number, i: number) => (
                    <span key={i} style={{ display: "inline-block", height: "1.15em", overflow: "hidden" }}>
                        <span
                            ref={(el) => {
                                digitRefs.current[i] = el
                            }}
                            style={{ display: "block", transform: `translateY(${-init.digits[i] * 1.15}em)` }}
                        >
                            {COLUMN.map((n) => (
                                <span key={n} style={{ display: "block", height: "1.15em" }}>
                                    {n % 10}
                                </span>
                            ))}
                        </span>
                    </span>
                ))}
                <span>&nbsp;{t.countUnit}</span>
            </div>
            <div
                style={{
                    position: "absolute",
                    left: 552 * u,
                    top: 320 * u,
                    transform: "translate(-100%, -50%)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6 * u,
                    color: adv.mutedColor,
                    fontFamily: ff,
                    fontSize: ty.regions.size * u,
                    fontWeight: wt(ty.regions.weight),
                    lineHeight: 1,
                    whiteSpace: "nowrap",
                }}
            >
                <Pic img={pic("regions")} tint={tint} color={adv.mutedColor} w={16 * u} h={16 * u}>
                    <svg width={16 * u} height={16 * u} viewBox="0 0 16 16" fill="none" stroke={adv.mutedColor} strokeWidth={1.5} style={{ display: "block" }}>
                        <circle cx="8" cy="8" r="6.5" />
                        <path d="M1.5 8h13M8 1.5c1.8 1.9 2.7 4 2.7 6.5S9.8 12.6 8 14.5C6.2 12.6 5.3 10.5 5.3 8S6.2 3.4 8 1.5z" />
                    </svg>
                </Pic>
                <span>{t.regions}</span>
            </div>
            <Txt x={552} y={356} u={u} ff={ff} size={ty.tag.size} weight={wt(ty.tag.weight)} color={c.text} align="right">{t.tag}</Txt>
        </>
    )
}

function ConfirmBody(props: any) {
    const { u, ff, c, adv, pic, tint, t, ty, onClose } = props
    // Two lines fit above the buttons; empty rows are skipped rather than left as gaps.
    const lines = (Array.isArray(t.message) ? t.message : []).filter((l: any) => typeof l === "string" && l.trim()).slice(0, 2)
    return (
        <>
            <button aria-label="Close" onClick={onClose} style={{ ...BUTTON_RESET, left: (520 - 17) * u, top: (44 - 17) * u, width: 34 * u, height: 34 * u }}>
                <Pic img={pic("close")} tint={tint} color={adv.mutedColor} w={15 * u} h={15 * u}>
                    <CloseGlyph size={15 * u} color={adv.mutedColor} />
                </Pic>
            </button>
            {lines.map((line: string, i: number) => (
                <Txt key={i} x={33} y={105 + 34 * i} u={u} ff={ff} size={ty.message.size} weight={wt(ty.message.weight)} color={adv.mutedColor}>
                    {line}
                </Txt>
            ))}
            <button
                onClick={onClose}
                style={{
                    ...BUTTON_RESET,
                    left: 33 * u,
                    top: 187 * u,
                    width: 244 * u,
                    height: 53 * u,
                    fontFamily: ff,
                    fontSize: ty.cancel.size * u,
                    fontWeight: wt(ty.cancel.weight),
                    color: c.text,
                }}
            >
                {t.cancel}
            </button>
            <button
                onClick={onClose}
                style={{
                    ...BUTTON_RESET,
                    left: 289 * u,
                    top: 187 * u,
                    width: 243 * u,
                    height: 53 * u,
                    borderRadius: 26.5 * u,
                    background: adv.dangerColor,
                    fontFamily: ff,
                    fontSize: ty.confirm.size * u,
                    fontWeight: wt(ty.confirm.weight),
                    color: "#F4F1EE",
                }}
            >
                {t.confirm}
            </button>
        </>
    )
}

function geometry(P: any, W: number, H: number, slotW: number, slotH: number) {
    // "flight" is the old name of the release card; saved instances still say it.
    const kind = P.hasSlot ? "slot" : P.preset === "confirm" ? "confirm" : "release"
    const ref = kind === "confirm" ? CONFIRM : RELEASE
    const aspect = ref.w / ref.h
    const s = Math.max(160, Math.min(P.size, W * 0.9, H * 0.86 * aspect))
    const k = s / REF_SIZE
    const unit = s / ref.w
    let cw = s,
        ch = s / aspect
    if (kind === "slot" && slotW > 4 && slotH > 4) {
        cw = slotW
        ch = slotH
    }
    return { kind, s, k, unit, cw, ch, W, H }
}

function frame(e: number, g: any, P: any, st: any) {
    const adv = P.adv
    const ph = adv.pillHeight * g.k
    const pw = st.lw + 2 * adv.pillPadX * g.k
    const bw = lerp(pw, g.cw, e)
    const bh = lerp(ph, g.ch, e)
    const rc = ((clamp(P.rounded, 0, 100) / 100) * Math.min(g.cw, g.ch)) / 2
    const r = Math.max(0, Math.min(lerp(rc, bh / 2, smoothstep(ph * 1.6, ph, bh)), bw / 2, bh / 2))
    const cx = g.W / 2 + (P.pl.x / 100) * g.W
    const cy = (g.H * clamp(adv.centerY, 0, 100)) / 100 + (P.pl.y / 100) * g.H
    const hk = Math.max(0, adv.hover) / 50
    const ov = st.ov * hk
    const nx = clamp((st.sx - cx) / Math.max(1, g.cw / 2), -1, 1)
    const ny = clamp((st.sy - cy) / Math.max(1, g.ch / 2), -1, 1)
    const reach = adv.magnet * g.k * (1 - e) * ov
    const mx = nx * reach
    const my = ny * reach
    const tilt = adv.tiltDeg * ov * e
    const sc = 1 + 0.04 * ov * (1 - e) - 0.03 * st.press * hk * (1 - e * 0.7)
    const left = cx - bw / 2
    const top = cy - bh / 2

    const b = smoothstep(clamp(adv.bodyStart, 0, 99) / 100, 1, e)
    const bs = clamp(adv.bodyScale, 10, 100) / 100

    const lead = clamp(adv.labelLead / 100, 0.1, 1)
    const el = P.labelInCard ? smoothstep(0.08, lead, e) : 0
    const lx = lerp((bw - st.lw) / 2, adv.cardPad * g.unit, el)
    const ly = lerp((bh - st.lh) / 2, adv.titleY * g.unit - st.lh / 2, el)
    const lo = P.labelInCard ? 1 : 1 - smoothstep(0.1, 0.4, e)

    const hx = st.sx - (left + mx)
    const hy = st.sy - (top + my)
    const R = Math.max(bw, bh) * 0.6

    return {
        b,
        box: {
            left: `${left}px`,
            top: `${top}px`,
            width: `${bw}px`,
            height: `${bh}px`,
            borderRadius: `${r}px`,
            background: mixColor(P.colors.button, P.colors.card, e),
            boxShadow: adv.borderWidth > 0 ? `inset 0 0 0 ${adv.borderWidth}px ${adv.borderColor}` : "none",
            transform: `translate(${mx}px, ${my}px) perspective(1400px) rotateX(${-ny * tilt}deg) rotateY(${nx * tilt}deg) scale(${sc})`,
            cursor: e < 0.5 ? "pointer" : "default",
        },
        body: {
            left: `${(bw - g.cw) / 2}px`,
            top: `${(bh - g.ch) / 2}px`,
            width: `${g.cw}px`,
            height: `${g.ch}px`,
            opacity: `${b}`,
            filter: `blur(${(adv.blurPx * g.k * (1 - b)).toFixed(2)}px)`,
            transform: `scale(${lerp(bs, 1, b)})`,
            pointerEvents: b > 0.6 ? "auto" : "none",
        },
        label: {
            defaultValue: "Ship v2.4",
            transform: `translate(${lx}px, ${ly}px)`,
            opacity: `${lo}`,
        },
        hl: {
            background: `radial-gradient(${R}px circle at ${hx}px ${hy}px, rgba(255,255,255,${((adv.glow / 100) * ov).toFixed(3)}), rgba(255,255,255,0))`,
        },
    }
}

function __OriginkitBase_ButtonMorphCard(props: any) {
    props = withMovedControls(props)
    const {
        size = 516,
        label = "Ship v2.4",
        font = { fontFamily: "Inter", fontWeight: 500, fontSize: 20, letterSpacing: "-0.01em", lineHeight: "1.2em" },
        colors = {},
        card,
        preset = "release",
        labelInCard = true,
        duration = 340,
        rounded = 16,
        autoplay = true,
        icons,
        releaseText,
        confirmText,
        placement,
        style,
    } = props
    const background = props.background || "#000000"
    const adv = { ...ADVANCED_DEFAULTS, ...(props.advanced ?? {}) }
    // The card's secondary and status text colours sit in Colors on the panel.
    if (colors.muted) adv.mutedColor = colors.muted
    if (colors.status) adv.statusColor = colors.status
    const ty = {} as Record<TextRole, { size: number; weight: string }>
    for (const k of Object.keys(DEFAULT_TEXT_FONTS) as TextRole[]) ty[k] = { ...DEFAULT_TEXT_FONTS[k], ...props[`${k}Font`] }
    const pl = { ...DEFAULT_PLACEMENT, ...placement }
    const c = {
        button: colors.button || "#1A1D23",
        text: colors.text || "#D9D8D6",
        card: colors.card || "#1A1D23",
    }
    const slot: any = Array.isArray(card) ? card[0] : card
    const hasSlot = React.isValidElement(slot)
    const ff = font?.fontFamily ?? "Inter"
    const fs = parseFloat(String(font?.fontSize ?? 20)) || 20

    const ic = { ...DEFAULT_ICONS, ...icons }
    const tint = ic.tint
    // Each slot draws only its own upload; an empty slot keeps the built-in glyph.
    const pic = (k: "marker" | "regions" | "close") => {
        const src = imageOf(ic[k])
        return src ? { src, offsetY: (ic as any)[`${k}Y`] ?? 0 } : undefined
    }
    const rText = { ...DEFAULT_RELEASE_TEXT, ...releaseText }
    const cText = { ...DEFAULT_CONFIRM_TEXT, ...confirmText }
    const digits = String(clamp(Math.round(Number(rText.count) || 0), 0, 999)).split("").map(Number)

    const rt = RenderTarget.current()
    const isStatic = rt === RenderTarget.export || rt === RenderTarget.thumbnail
    const isCanvas = rt === RenderTarget.canvas
    const reduced =
        typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const P = { size, preset, hasSlot, rounded, duration, autoplay, labelInCard, adv, colors: c, pl, digits }
    const propsRef = useRef<any>(P)
    propsRef.current = P

    const [stage, setStage] = useState<[number, number]>([1200, 800])
    const [slotSize, setSlotSize] = useState<[number, number]>([0, 0])

    const stRef = useRef<any>(null)
    if (!stRef.current) {
        const still = isStatic || reduced
        stRef.current = {
            u: still ? 1 : 0,
            dir: 1,
            e: still ? 1 : 0,
            open: reduced,
            manual: false,
            loopT: -adv.startDelay,
            rollP: still ? 1 : 0,
            W: 1200,
            H: 800,
            slotW: 0,
            slotH: 0,
            lw: label.length * fs * 0.5,
            lh: fs * 1.2,
            px: 600,
            py: 400,
            sx: 600,
            sy: 400,
            ov: 0,
            overT: 0,
            press: 0,
            pressT: 0,
            reduced,
        }
    }
    const st = stRef.current

    const rootRef = useRef<HTMLDivElement>(null)
    const boxRef = useRef<HTMLDivElement>(null)
    const bodyRef = useRef<HTMLDivElement>(null)
    const labelRef = useRef<HTMLDivElement>(null)
    const hlRef = useRef<HTMLDivElement>(null)
    const measureRef = useRef<HTMLDivElement>(null)
    const digitRefs = useRef<(HTMLSpanElement | null)[]>([])
    const solidRef = useRef<SVGPathElement>(null)
    const markerRef = useRef<HTMLDivElement>(null)

    const openCard = () => {
        if (isCanvas) return
        st.manual = true
        st.open = true
    }
    const closeCard = () => {
        if (isCanvas) return
        st.manual = true
        st.open = false
    }
    const onClose = (e: any) => {
        e.stopPropagation()
        closeCard()
    }

    // Stage size
    useLayoutEffect(() => {
        const el = rootRef.current
        if (!el) return
        const measure = () => {
            const w = el.offsetWidth || 1200
            const h = el.offsetHeight || 800
            st.W = w
            st.H = h
            setStage((s) => (s[0] === w && s[1] === h ? s : [w, h]))
        }
        measure()
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    // Label size
    useLayoutEffect(() => {
        const el = labelRef.current
        if (!el) return
        const measure = () => {
            st.lw = el.offsetWidth
            st.lh = el.offsetHeight
        }
        measure()
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    // Connected card's natural size
    useLayoutEffect(() => {
        const el = measureRef.current
        if (!hasSlot || !el) {
            st.slotW = 0
            st.slotH = 0
            return
        }
        const measure = () => {
            const w = el.offsetWidth
            const h = el.offsetHeight
            st.slotW = w
            st.slotH = h
            setSlotSize((s) => (s[0] === w && s[1] === h ? s : [w, h]))
        }
        measure()
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        return () => ro.disconnect()
    }, [hasSlot])

    // Release + Esc on window
    useEffect(() => {
        const up = () => {
            st.pressT = 0
        }
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape" && st.e > 0.5) closeCard()
        }
        window.addEventListener("pointerup", up)
        window.addEventListener("pointercancel", up)
        window.addEventListener("keydown", key)
        return () => {
            window.removeEventListener("pointerup", up)
            window.removeEventListener("pointercancel", up)
            window.removeEventListener("keydown", key)
        }
    }, [])

    // Frame loop
    useEffect(() => {
        if (isStatic) return
        let raf = 0
        let last = -1
        // Off-screen cards stop animating until they scroll back in.
        let visible = true
        const step = (dt: number) => {
            const p = propsRef.current
            const a = p.adv
            const ms = dt * 1000
            const openMs = Math.max(1, p.duration)
            const closeMs = Math.max(1, a.closeMs)
            const auto = (p.autoplay || isCanvas) && !st.manual && !st.reduced

            if (st.reduced) {
                st.u = st.open ? 1 : 0
                st.dir = st.open ? 1 : -1
            } else if (auto) {
                st.loopT += ms
                const hold = Math.max(0, a.holdMs)
                const rest = Math.max(0, a.restMs)
                const L = openMs + hold + closeMs + rest
                if (st.loopT < 0) {
                    st.u = 0
                    st.dir = 1
                } else {
                    const tau = st.loopT % L
                    if (tau < openMs) {
                        st.dir = 1
                        st.u = tau / openMs
                    } else if (tau < openMs + hold) {
                        st.dir = 1
                        st.u = 1
                    } else if (tau < openMs + hold + closeMs) {
                        st.dir = -1
                        st.u = 1 - (tau - openMs - hold) / closeMs
                    } else {
                        st.dir = -1
                        st.u = 0
                    }
                }
                st.open = st.dir > 0 && st.u > 0
            } else {
                const target = st.open ? 1 : 0
                if (target > st.u) {
                    st.dir = 1
                    st.u = Math.min(1, st.u + ms / openMs)
                } else if (target < st.u) {
                    st.dir = -1
                    st.u = Math.max(0, st.u - ms / closeMs)
                }
            }

            const e =
                st.dir > 0
                    ? cubicBezier(a.openX1 / 100, a.openY1 / 100, a.openX2 / 100, a.openY2 / 100)(st.u)
                    : 1 - cubicBezier(a.closeX1 / 100, a.closeY1 / 100, a.closeX2 / 100, a.closeY2 / 100)(1 - st.u)
            st.e = e

            if (st.reduced) st.rollP = st.open ? 1 : 0
            else {
                const rollTarget = st.dir > 0 && e > 0.5 ? 1 : 0
                const rate = ms / Math.max(1, a.rollMs)
                st.rollP = rollTarget > st.rollP ? Math.min(1, st.rollP + rate) : Math.max(0, st.rollP - rate * 2)
            }

            const kOver = 1 - Math.exp(-dt * 8)
            st.ov += (st.overT - st.ov) * kOver
            st.press += (st.pressT - st.press) * (1 - Math.exp(-dt * 14))
            const kPos = 1 - Math.exp(-dt * 10)
            st.sx += (st.px - st.sx) * kPos
            st.sy += (st.py - st.sy) * kPos

            const g = geometry(p, st.W, st.H, st.slotW, st.slotH)
            const f = frame(e, g, p, st)
            if (boxRef.current) Object.assign(boxRef.current.style, f.box)
            if (bodyRef.current) Object.assign(bodyRef.current.style, f.body)
            if (labelRef.current) Object.assign(labelRef.current.style, f.label)
            if (hlRef.current) Object.assign(hlRef.current.style, f.hl)

            const d = details(st.rollP, a, p.digits)
            digitRefs.current.forEach((el, i) => {
                if (el) el.style.transform = `translateY(${-d.digits[i] * 1.15}em)`
            })
            if (solidRef.current) solidRef.current.setAttribute("stroke-dasharray", `${d.prog} 100`)
            if (markerRef.current) {
                markerRef.current.style.left = `${d.x * g.unit}px`
                markerRef.current.style.top = `${d.y * g.unit}px`
                markerRef.current.style.transform = `translate(-50%, -50%) rotate(${d.ang}rad)`
            }
        }
        const loop = (now: number) => {
            if (!visible) {
                raf = 0
                return
            }
            raf = requestAnimationFrame(loop)
            const dt = last < 0 ? 0 : Math.min((now - last) / 1000, 1 / 20)
            last = now
            step(dt)
        }
        const io =
            typeof IntersectionObserver !== "undefined"
                ? new IntersectionObserver(([e]) => {
                      visible = e.isIntersecting
                      if (visible && !raf) {
                          last = -1
                          raf = requestAnimationFrame(loop)
                      }
                  })
                : null
        if (io && rootRef.current) io.observe(rootRef.current)
        raf = requestAnimationFrame(loop)
        return () => {
            cancelAnimationFrame(raf)
            io?.disconnect()
        }
    }, [])

    const g = geometry(P, stage[0], stage[1], slotSize[0], slotSize[1])
    const f = frame(st.e, g, P, st)
    const init = details(st.rollP, adv, digits)
    digitRefs.current.length = digits.length

    const onPointer = (e: any) => {
        const pt = localPoint(e, rootRef.current)
        st.px = pt.x
        st.py = pt.y
        if (st.overT === 0 && st.ov < 0.02) {
            st.sx = pt.x
            st.sy = pt.y
        }
        st.overT = 1
    }

    let content: React.ReactNode = null
    if (hasSlot) {
        const el = slot as React.ReactElement<any>
        content = React.cloneElement(el, {
            style: { ...((el.props && el.props.style) || {}), width: "100%", height: "100%" },
        })
    } else if (g.kind === "confirm") {
        content = <ConfirmBody u={g.unit} ff={ff} c={c} adv={adv} pic={pic} tint={tint} t={cText} ty={ty} onClose={onClose} />
    } else {
        content = (
            <ReleaseBody
                u={g.unit}
                ff={ff}
                c={c}
                adv={adv}
                pic={pic}
                tint={tint}
                t={rText}
                ty={ty}
                digits={digits}
                init={init}
                digitRefs={digitRefs}
                solidRef={solidRef}
                markerRef={markerRef}
                onClose={onClose}
            />
        )
    }

    return (
        <div
            ref={rootRef}
            style={{
                minWidth: 1200,
                minHeight: 800,
                width: "100%",
                height: "100%",
                ...style,
                position: "relative",
                background,
                overflow: "hidden",
                isolation: "isolate",
                userSelect: "none",
                touchAction: "manipulation",
            }}
            onPointerEnter={onPointer}
            onPointerMove={onPointer}
            onPointerLeave={() => {
                st.overT = 0
            }}
            onPointerDown={() => {
                st.pressT = 1
            }}
            onClick={() => {
                if (st.e > 0.5) closeCard()
            }}
        >
            {hasSlot && (
                <div
                    ref={measureRef}
                    aria-hidden
                    style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: "max-content",
                        visibility: "hidden",
                        pointerEvents: "none",
                        zIndex: -1,
                    }}
                >
                    {slot}
                </div>
            )}
            <div
                ref={boxRef}
                role="button"
                tabIndex={0}
                aria-label={label}
                onClick={(e) => {
                    e.stopPropagation()
                    if (st.e < 0.5) openCard()
                }}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        if (st.e < 0.5) openCard()
                        else closeCard()
                    }
                }}
                style={{
                    position: "absolute",
                    overflow: "hidden",
                    transformOrigin: "50% 50%",
                    willChange: "transform",
                    outline: "none",
                    ...f.box,
                }}
            >
                <div ref={bodyRef} style={{ position: "absolute", transformOrigin: "50% 50%", ...(f.body as any) }}>
                    {content}
                </div>
                <div ref={hlRef} style={{ position: "absolute", inset: 0, pointerEvents: "none", ...f.hl }} />
                <div
                    ref={labelRef}
                    style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        whiteSpace: "nowrap",
                        pointerEvents: "none",
                        fontFamily: ff,
                        fontWeight: font?.fontWeight ?? 500,
                        fontStyle: font?.fontStyle,
                        letterSpacing: font?.letterSpacing ?? "-0.01em",
                        lineHeight: font?.lineHeight ?? "1.2em",
                        fontSize: fs * g.k,
                        color: c.text,
                        ...f.label,
                    }}
                >
                    {label}
                </div>
            </div>
            {adv.grain > 0 && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        backgroundImage: GRAIN_URL,
                        backgroundSize: "160px 160px",
                        opacity: (adv.grain / 100) * 0.5,
                        mixBlendMode: "overlay",
                    }}
                />
            )}
            {adv.vignette > 0 && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,${(adv.vignette / 100) * 0.85}) 100%)`,
                    }}
                />
            )}
        </div>
    )
}

// A connected card replaces the built-in one, so its text fields have nothing to drive.
const hasCard = (p: any) => (Array.isArray(p.card) ? p.card.length > 0 : !!p.card)

// Control order arranged in the builder.

const __originkitPresetProps = {
  "background": "#00000000",
  "colors": {
    "card": "#1A1D23",
    "text": "#D9D8D6",
    "button": "#1A1D23"
  },
  "size": 1000
};

export default function ButtonMorphCard(props: Record<string, unknown>) {
  return <__OriginkitBase_ButtonMorphCard {...(__originkitPresetProps as Record<string, unknown>)} {...props} />;
}
