const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderProfile(data) {
  $('.name').textContent = $('#title').textContent = data.name;
  $('#affiliation').textContent = data.affiliation;
  $('#bio').replaceChildren(...data.bio.map(p => element('p', p)));
  $('#credit').textContent = '© ' + new Date().getFullYear() + ' ' + data.name;
  const linkedin = new URL(data.linkedin);
  if (linkedin.protocol === 'https:') $('#linkedin').href = linkedin.href;

  const image = $('#photo');
  image.alt = data.name;
  image.onerror = () => {
    if (data.portraitSource && !image.classList.contains('original')) {
      image.classList.add('original');
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        image.onload = null;
        const portrait = document.createElement('canvas');
        portrait.width = 380;
        portrait.height = 456;
        const ctx = portrait.getContext('2d');
        const sky = ctx.createLinearGradient(0, 0, 380, 456);
        sky.addColorStop(0, '#eaf0f4');
        sky.addColorStop(1, '#d1dce4');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 380, 456);
        ctx.drawImage(image, 16, 260, 380, 456, 0, 0, 380, 456);
        const download = element('a');
        download.href = portrait.toDataURL('image/jpeg', .96);
        download.download = 'profile.jpg';
        download.title = 'Download portrait';
        download.setAttribute('aria-label', 'Download portrait');
        image.replaceWith(download);
        download.append(image);
      };
      image.src = data.portraitSource;
    } else {
      image.parentElement.hidden = true;
    }
  };
  image.src = data.photo;
}

function row(heading, body) {
  const block = element('div', null, 'row');
  block.append(element('h3', heading), body);
  return block;
}

function renderResume(groups) {
  for (const { group, entries } of groups) {
    const list = element('div');
    for (const { title, date, text } of entries) {
      const item = element('article');
      const head = element('div', null, 'entry');
      head.append(element('h4', title));
      if (date) head.append(element('span', date));
      item.append(head, element('p', text));
      list.append(item);
    }
    $('#experience').append(row(group, list));
  }
}

function illustration(key) {
  const paths = {
    signal: 'M1 18H55 M4 18Q11 -9 18 18T32 18T46 18L50 18 M12 5V31 M26 5V31 M40 5V31',
    bike: 'M19 24a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M53 24a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M11 24l10-14h17L26 24H11M26 24L18 5m-5 0h10M45 24 36 4h7',
    trail: 'M1 30 20 5l9 12 8-10 18 23M12 16l5 1 3-4 4 4 3-2 M20 30l9-13M1 30h54'
  };
  if (!paths[key]) return null;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 56 36');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', paths[key]);
  svg.append(path);
  return svg;
}

function renderLists({ interests, goals }) {
  for (const { title, text, icon } of interests) {
    const item = element('article');
    const sketch = illustration(icon);
    if (sketch) item.append(sketch);
    item.append(element('h3', title), element('p', text));
    $('#topics').append(item);
  }
  for (const { title, text } of goals) {
    $('#plans').append(row(title, element('p', text)));
  }
}

function setupMenu() {
  const menu = $('.menu');
  const close = () => menu.setAttribute('aria-expanded', 'false');
  menu.addEventListener('click', () => {
    menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      close();
      menu.focus();
    }
  });
  $('nav').addEventListener('focusout', event => {
    if (!event.currentTarget.contains(event.relatedTarget)) close();
  });
  matchMedia('(max-width: 590px)').addEventListener('change', close);
}

function revealContent() {
  if (motion.matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('shown');
        observer.unobserve(entry.target);
      }
    }
  });
  document.querySelectorAll('.row, #topics article, h2').forEach(node => {
    node.classList.add('reveal');
    observer.observe(node);
  });
}

// Draw a family of related signals. The middle trace has a few sample points.
function wavePainter() {
  const canvas = $('#waves');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let width, height, ratio, baseline, amplitude, last;

  return (scroll, resize) => {
    if (resize) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const home = $('#home');
      const band = parseFloat(getComputedStyle(home).paddingBottom);
      baseline = Math.min(height * .9, home.getBoundingClientRect().bottom + scroll - band / 2);
      amplitude = Math.min(band * .28, width * .063, 63);
    }
    const phase = motion.matches ? 0 : scroll * .0027;
    if (!resize && phase === last) return;
    last = phase;
    ctx.clearRect(0, 0, width, height);
    const center = baseline - 32 * Math.sin(phase);
    const fade = Math.min(1, scroll / Math.max(1, amplitude * 2));
    const opacity = motion.matches ? .48 : 1 - .63 * fade;
    const y = (t, k) => center + amplitude * (
      .73 * Math.sin(10 * t + phase - .35 + .92 * k) +
      .34 * Math.cos(15 * t - phase * .7 + k) +
      k * (.62 + .4 * Math.cos(10 * t + phase))
    );

    ctx.globalAlpha = opacity;
    for (let i = -8; i <= 8; i++) {
      const k = i / 8;
      ctx.beginPath();
      for (let x = 0; x <= width + 5; x += 5) ctx.lineTo(x, y(x / width, k));
      ctx.lineWidth = i === 0 ? 1.25 : .8;
      ctx.strokeStyle = i === 0 ? '#82a6bf' : 'rgba(125, 164, 193, .36)';
      ctx.stroke();
    }
    for (const t of [.08, .245, .44, .64, .83, .957]) {
      ctx.beginPath();
      ctx.arc(width * t, y(t, 0), 3.2, 0, 2 * Math.PI);
      ctx.fillStyle = '#729ab7';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
}

function trackPage() {
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const sections = links.map(a => $(a.hash));
  const paint = wavePainter();
  const header = $('header');
  let pending = false, resized = true, current;
  function frame() {
    pending = false;
    const scroll = window.scrollY;
    const cursor = header.offsetHeight + innerHeight * .23;
    const bottom = scroll + innerHeight >= document.documentElement.scrollHeight - 2;
    let active = links[0];
    sections.forEach((section, i) => {
      if (bottom || section.getBoundingClientRect().top <= cursor) active = links[i];
    });
    if (active !== current) {
      links.forEach(a => a.removeAttribute('aria-current'));
      active.setAttribute('aria-current', 'location');
      current = active;
    }
    paint(scroll, resized);
    resized = false;
  }
  function schedule() {
    if (!pending) requestAnimationFrame(frame);
    pending = true;
  }
  function resize() {
    resized = true;
    schedule();
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', resize);
  motion.addEventListener('change', resize);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe($('#home'));
  frame();
}

// A small text PDF with selectable type. Everything in the file is ASCII,
// including octal escapes for standard WinAnsi punctuation, so offsets are bytes.
function resumePDF(data) {
  const pages = [''];
  const ink = '.12 .17 .21', blue = '.17 .34 .48', gray = '.26 .32 .37';
  const codes = { '–': 150, '—': 151, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149 };
  const escapePDF = s => s.replace(/[^\x20-\x7e]|[\\()]/gu, c => {
    const n = codes[c] ?? c.codePointAt(0);
    return '\\' + (n > 255 ? 63 : n).toString(8).padStart(3, '0');
  });
  const put = s => { pages[pages.length - 1] += s + '\n'; };
  let y = 730;
  function line(text, size, font, color, x = 50) {
    put('BT /F' + font + ' ' + size + ' Tf ' + color + ' rg ' +
        x + ' ' + y + ' Td (' + escapePDF(text) + ') Tj ET');
  }
  function room(points) {
    if (y - points < 40) {
      pages.push('');
      y = 742;
      line(data.name, 14, 2, ink);
      y -= 32;
    }
  }
  function wrap(text, max = 86) {
    const lines = [];
    for (const word of text.split(/\s+/)) {
      const prev = lines.at(-1);
      if (!prev || prev.length + word.length >= max) lines.push(word);
      else lines[lines.length - 1] += ' ' + word;
    }
    return lines;
  }
  line(data.name, 30, 3, ink);
  y -= 23;
  line(data.affiliation, 12, 1, blue);
  y -= 18;
  line('github.com/enfortin    /    ' + data.linkedin.replace(/^https?:\/\/(www\.)?/, ''), 10, 1, gray);
  y -= 34;

  for (const { group, entries } of data.resume) {
    room(72);
    line(group.toUpperCase(), 10, 2, blue);
    put('.8 .85 .88 RG .6 w 50 ' + (y - 8) + ' m 562 ' + (y - 8) + ' l S');
    y -= 28;
    for (const { title, date, text } of entries) {
      const lines = wrap(text);
      room(22 + 14 * lines.length);
      line(title, 12, 2, ink);
      if (date) line(date, 10, 1, gray, 456);
      y -= 17;
      for (const part of lines) {
        room(14);
        line(part, 10.5, 1, gray);
        y -= 14;
      }
      y -= 12;
    }
    y -= 8;
  }

  const fonts = ['Helvetica', 'Helvetica-Bold', 'Times-Roman'].map(name =>
    '<< /Type /Font /Subtype /Type1 /BaseFont /' + name + ' /Encoding /WinAnsiEncoding >>');
  const kids = pages.map((_, i) => (6 + 2 * i) + ' 0 R').join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids + '] >>',
    ...fonts
  ];
  pages.forEach((stream, i) => {
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ' +
      '/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ' +
      (7 + i * 2) + ' 0 R >>');
    objects.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream');
  });
  let pdf = '%PDF-1.4\n';
  let xref = 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
    pdf += (i + 1) + ' 0 obj\n' + obj + '\nendobj\n';
  });
  pdf += xref + 'trailer\n<< /Size ' + (objects.length + 1) +
    ' /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF\n';
  return new Blob([pdf], { type: 'application/pdf' });
}

async function start() {
  setupMenu();
  try {
    const response = await fetch('./data.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    renderProfile(data);
    renderResume(data.resume);
    renderLists(data);
    $('#pdf').href = URL.createObjectURL(resumePDF(data));
    $('#pdf').hidden = false;
  } catch (error) {
    console.error('Could not load profile', error);
    $('#status').textContent = 'This profile couldn’t load. Please refresh or visit GitHub using the link above.';
    $('#status').hidden = false;
    return;
  }
  revealContent();
  trackPage();
  const target = [...document.querySelectorAll('main section')].find(s => '#' + s.id === location.hash);
  if (target) target.scrollIntoView({ behavior: 'instant' });
}

start();
