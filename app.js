const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function renderProfile(data) {
  $('#title').textContent = data.name;
  $('#affiliation').textContent = data.affiliation;
  $('#bio').replaceChildren(...data.bio.map(p => element('p', p)));
  const linkedin = new URL(data.linkedin);
  if (linkedin.protocol === 'https:') $('#linkedin').href = linkedin.href;

  const image = $('#photo');
  image.alt = data.name;
  image.onerror = () => {
    image.onerror = null;
    image.parentElement.hidden = true;
  };
  image.src = data.portraits?.[data.photo] || data.photo;
}

function row(heading, body) {
  const block = element('div', null, 'row');
  block.append(element('h2', heading), body);
  return block;
}

function renderResume(groups) {
  for (const { group, entries } of groups) {
    const list = element('div');
    for (const { title, date, text } of entries) {
      const item = element('article');
      const head = element('div', null, 'entry');
      head.append(element('h3', title));
      if (date) head.append(element('span', date));
      item.append(head, element('p', text));
      list.append(item);
    }
    $('#experience').append(row(group, list));
  }
}

// Each collection accepts plain paragraphs or { "title": "...", "text": "..." } entries.
function renderCollection(target, entries) {
  const list = $(target);
  for (const entry of entries) {
    if (typeof entry === 'string') {
      list.append(element('p', entry, 'paragraph'));
    } else {
      list.append(row(entry.title, element('p', entry.text)));
    }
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
  matchMedia('(max-width: 680px)').addEventListener('change', close);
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
  document.querySelectorAll('.intro, .portrait, .row, .paragraph, .page-title').forEach(node => {
    node.classList.add('reveal');
    observer.observe(node);
  });
}

// Draw a family of related signals. The middle trace has a few sample points.
function wavePainter() {
  const canvas = $('#waves');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let width, height, ratio, baseline, amplitude, last, overText;

  return (scroll, resize) => {
    if (resize) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const section = $('main section');
      const band = parseFloat(getComputedStyle(section).paddingBottom);
      const bandCenter = section.getBoundingClientRect().bottom + scroll - band / 2;
      baseline = Math.min(height * .92, Math.max(height * .82, bandCenter));
      overText = bandCenter > height || section.id === 'resume';
      amplitude = Math.min(band * .28, width * .063, 63);
    }
    const phase = motion.matches ? 0 : scroll * .0027;
    if (!resize && phase === last) return;
    last = phase;
    ctx.clearRect(0, 0, width, height);
    const center = baseline - 32 * Math.sin(phase);
    const fade = Math.min(1, scroll / Math.max(1, amplitude * 2));
    const opacity = overText ? .16 : motion.matches ? .48 : 1 - .8 * fade;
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

// Only schedule work when a frame is needed. Reduced motion uses a still drawing.
function setupWaves() {
  const paint = wavePainter();
  let pending = false;
  let resized = true;

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      paint(window.scrollY, resized);
      resized = false;
      pending = false;
    });
  }

  function resize() {
    resized = true;
    schedule();
  }

  window.addEventListener('scroll', () => {
    if (!motion.matches) schedule();
  }, { passive: true });
  window.addEventListener('resize', resize);
  motion.addEventListener('change', resize);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe($('main'));
  schedule();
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

function setupDownload(data) {
  const pdf = resumePDF(data);
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    $('#pdf').href = reader.result;
    $('#pdf').hidden = false;
  });
  reader.readAsDataURL(pdf);
}

async function start() {
  setupMenu();
  try {
    const response = await fetch('./data.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    $('.name').textContent = data.name;
    if ($('#home')) renderProfile(data);
    if ($('#resume')) {
      renderResume(data.resume);
      setupDownload(data);
      $('#credit').textContent = '© ' + new Date().getFullYear() + ' ' + data.name;
    }
    if ($('#portfolio')) renderCollection('#projects', data.portfolio);
    if ($('#interest')) renderCollection('#topics', data.interests);
    if ($('#goals')) renderCollection('#plans', data.goals);
  } catch (error) {
    console.error('Could not load profile', error);
    $('#status').textContent = 'This page couldn’t load. Please refresh or visit GitHub using the link above.';
    $('#status').hidden = false;
    return;
  }
  revealContent();
  setupWaves();
}

start();
