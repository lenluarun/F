// Adapted from the supplied Originkit QR Code Assemble component.
const ECC_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]
const BLOCKS_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5]

function rawModules(v        ) {
    let r = (16 * v + 128) * v + 64
    if (v >= 2) {
        const a = Math.floor(v / 7) + 2
        r -= (25 * a - 10) * a - 55
        if (v >= 7) r -= 36
    }
    return r
}
function gfMul(x        , y        ) {
    let z = 0
    for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11d)
        z ^= ((y >>> i) & 1) * x
    }
    return z
}
function rsDivisor(deg        ) {
    const r           = new Array(deg).fill(0)
    r[deg - 1] = 1
    let root = 1
    for (let i = 0; i < deg; i++) {
        for (let j = 0; j < deg; j++) {
            r[j] = gfMul(r[j], root)
            if (j + 1 < deg) r[j] ^= r[j + 1]
        }
        root = gfMul(root, 2)
    }
    return r
}
function rsRemainder(data          , div          ) {
    const r           = div.map(() => 0)
    for (const b of data) {
        const f = b ^ (r.shift()          )
        r.push(0)
        for (let i = 0; i < div.length; i++) r[i] ^= gfMul(div[i], f)
    }
    return r
}

const MASKS                                        = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

function encodeQR(text        )                                   {
    const bytes = Array.from(new TextEncoder().encode(text || " "))
    const dataCap = (v        ) => (Math.floor(rawModules(v) / 8) - ECC_M[v] * BLOCKS_M[v]) * 8
    const need = (v        , len        ) => 4 + (v < 10 ? 8 : 16) + len * 8
    let ver = 1
    while (ver < 10 && need(ver, bytes.length) > dataCap(ver)) ver++
    while (need(ver, bytes.length) > dataCap(ver)) bytes.pop()

    const bits           = []
    const push = (val        , len        ) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1)
    }
    push(4, 4)
    push(bytes.length, ver < 10 ? 8 : 16)
    for (const b of bytes) push(b, 8)
    const cap = dataCap(ver)
    push(0, Math.min(4, cap - bits.length))
    push(0, (8 - (bits.length % 8)) % 8)
    for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) push(pad, 8)
    const data           = []
    for (let i = 0; i < bits.length; i += 8) {
        let b = 0
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]
        data.push(b)
    }

    const nb = BLOCKS_M[ver]
    const ecl = ECC_M[ver]
    const raw = Math.floor(rawModules(ver) / 8)
    const nShort = nb - (raw % nb)
    const shortLen = Math.floor(raw / nb)
    const div = rsDivisor(ecl)
    const blocks             = []
    for (let i = 0, k = 0; i < nb; i++) {
        const dat = data.slice(k, k + shortLen - ecl + (i < nShort ? 0 : 1))
        k += dat.length
        const ecc = rsRemainder(dat, div)
        if (i < nShort) dat.push(0)
        blocks.push(dat.concat(ecc))
    }
    const words           = []
    for (let i = 0; i < blocks[0].length; i++)
        for (let j = 0; j < blocks.length; j++)
            if (i !== shortLen - ecl || j >= nShort) words.push(blocks[j][i])

    const n = ver * 4 + 17
    const mod = new Uint8Array(n * n)
    const fn = new Uint8Array(n * n)
    const set = (x        , y        , d         ) => {
        mod[y * n + x] = d ? 1 : 0
        fn[y * n + x] = 1
    }
    for (let i = 0; i < n; i++) {
        set(6, i, i % 2 === 0)
        set(i, 6, i % 2 === 0)
    }
    const finder = (cx        , cy        ) => {
        for (let dy = -4; dy <= 4; dy++)
            for (let dx = -4; dx <= 4; dx++) {
                const d = Math.max(Math.abs(dx), Math.abs(dy))
                const x = cx + dx
                const y = cy + dy
                if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, d !== 2 && d !== 4)
            }
    }
    finder(3, 3)
    finder(n - 4, 3)
    finder(3, n - 4)
    if (ver > 1) {
        const na = Math.floor(ver / 7) + 2
        const step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2
        const pos = [6]
        for (let p = n - 7; pos.length < na; p -= step) pos.splice(1, 0, p)
        for (let i = 0; i < na; i++)
            for (let j = 0; j < na; j++) {
                if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue
                for (let dy = -2; dy <= 2; dy++)
                    for (let dx = -2; dx <= 2; dx++)
                        set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
            }
    }
    const writeFormat = (target            , mask        , mark         ) => {
        const d = (0 << 3) | mask
        let r = d
        for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
        const b = ((d << 10) | r) ^ 0x5412
        const w = (x        , y        , i        ) => {
            target[y * n + x] = (b >>> i) & 1
            if (mark) fn[y * n + x] = 1
        }
        for (let i = 0; i <= 5; i++) w(8, i, i)
        w(8, 7, 6)
        w(8, 8, 7)
        w(7, 8, 8)
        for (let i = 9; i < 15; i++) w(14 - i, 8, i)
        for (let i = 0; i < 8; i++) w(n - 1 - i, 8, i)
        for (let i = 8; i < 15; i++) w(8, n - 15 + i, i)
        target[(n - 8) * n + 8] = 1
        if (mark) fn[(n - 8) * n + 8] = 1
    }
    writeFormat(mod, 0, true)
    if (ver >= 7) {
        let r = ver
        for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25)
        const b = (ver << 12) | r
        for (let i = 0; i < 18; i++) {
            const bit = ((b >>> i) & 1) === 1
            const a = n - 11 + (i % 3)
            const c = Math.floor(i / 3)
            set(a, c, bit)
            set(c, a, bit)
        }
    }
    let bi = 0
    for (let right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5
        for (let v = 0; v < n; v++)
            for (let j = 0; j < 2; j++) {
                const x = right - j
                const up = ((right + 1) & 2) === 0
                const y = up ? n - 1 - v : v
                if (!fn[y * n + x] && bi < words.length * 8) {
                    mod[y * n + x] = (words[bi >>> 3] >>> (7 - (bi & 7))) & 1
                    bi++
                }
            }
    }
    const penalty = (a            ) => {
        let p = 0
        let dark = 0
        for (let y = 0; y < n; y++) {
            let runX = 1
            let runY = 1
            for (let x = 0; x < n; x++) {
                dark += a[y * n + x]
                if (x > 0) {
                    if (a[y * n + x] === a[y * n + x - 1]) runX++
                    else {
                        if (runX >= 5) p += runX - 2
                        runX = 1
                    }
                    if (a[x * n + y] === a[(x - 1) * n + y]) runY++
                    else {
                        if (runY >= 5) p += runY - 2
                        runY = 1
                    }
                }
            }
            if (runX >= 5) p += runX - 2
            if (runY >= 5) p += runY - 2
        }
        for (let y = 0; y < n - 1; y++)
            for (let x = 0; x < n - 1; x++) {
                const v = a[y * n + x]
                if (v === a[y * n + x + 1] && v === a[(y + 1) * n + x] && v === a[(y + 1) * n + x + 1]) p += 3
            }
        p += Math.max(0, Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1) * 10
        return p
    }
    let best = mod
    let bestScore = Infinity
    for (let m = 0; m < 8; m++) {
        const out = mod.slice()
        for (let y = 0; y < n; y++)
            for (let x = 0; x < n; x++) if (!fn[y * n + x] && MASKS[m](x, y)) out[y * n + x] ^= 1
        writeFormat(out, m, false)
        const sc = penalty(out)
        if (sc < bestScore) {
            bestScore = sc
            best = out
        }
    }
    return { n, cells: best }
}

