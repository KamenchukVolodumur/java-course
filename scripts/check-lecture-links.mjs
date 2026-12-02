// Checks the "📖 Матеріал / Reading" links in the labs: [Page → Heading](#pageId/sec-N-hM).
// Anchors are positional (the N-th "## " section, its M-th "### " heading), so after a lecture
// gains or loses a heading the links after it point elsewhere. For every link this script checks
// that the page and the anchor exist and that the heading there is still the one named in the link.
// Usage: node scripts/check-lecture-links.mjs   (exit code 1 if any link is broken)
import fs from 'node:fs'
import path from 'node:path'

const LECT = 'src/content/lectures'

// headingsOf[lang][pageId] = { 'sec-0': 'Title', 'sec-0-h1': 'Sub', ... } — same numbering as App.jsx
const headingsOf = { ua: {}, en: {} }
for (const ch of fs.readdirSync(LECT).filter(d => /^\d\d-/.test(d))) {
  for (const f of fs.readdirSync(path.join(LECT, ch)).filter(f => f.endsWith('.md'))) {
    const lang = f.endsWith('.en.md') ? 'en' : 'ua'
    const id = `${ch.slice(0, 2)}-${f.replace(/^\d+-/, '').replace(/(\.en)?\.md$/, '')}`
    const body = fs.readFileSync(path.join(LECT, ch, f), 'utf8').replace(/\r\n/g, '\n')
      .replace(/^---\n[\s\S]*?\n---\n?/, '')
    const anchors = {}
    let si = -1, hi = 0, inCode = false
    for (const line of body.split('\n')) {
      if (line.trim().startsWith('```')) { inCode = !inCode; continue }
      if (inCode) continue
      if (line.startsWith('## ')) { si++; hi = 0; anchors[`sec-${si}`] = line.slice(3).trim() }
      else if (si < 0 && line.trim()) si = 0 // text before the first "## " is an untitled section
      if (line.trim().startsWith('### ')) anchors[`sec-${si}-h${hi++}`] = line.trim().slice(4)
    }
    headingsOf[lang][id] = anchors
  }
}

const labFiles = [
  ...fs.readdirSync('src/data').filter(f => /^lab\d+\.js$/.test(f)).map(f => ['ua', path.join('src/data', f)]),
  ...fs.readdirSync('src/content/labs-en').filter(f => f.endsWith('.md')).map(f => ['en', path.join('src/content/labs-en', f)]),
]

let links = 0
const errors = []
for (const [lang, file] of labFiles) {
  const text = fs.readFileSync(file, 'utf8')
  for (const m of text.matchAll(/\[([^\]]+)\]\(#([\w-]+)(?:\/([\w-]+))?\)/g)) {
    const [, label, page, anchor] = m
    links++
    const pageAnchors = headingsOf[lang][page] || headingsOf.ua[page]
    if (!pageAnchors) { errors.push(`${file}: no page "${page}" (${label})`); continue }
    if (!anchor) continue
    const heading = pageAnchors[anchor]
    if (!heading) errors.push(`${file}: no ${page}/${anchor} (${label})`)
    else if (!label.endsWith(heading)) errors.push(`${file}: ${page}/${anchor} is now "${heading}", link says "${label}"`)
  }
}

for (const e of errors) console.error(e)
console.log(`${links} links checked, ${errors.length} broken`)
process.exit(errors.length ? 1 : 0)
