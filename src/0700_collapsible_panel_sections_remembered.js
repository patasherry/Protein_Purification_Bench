/* ---------- collapsible panel sections (remembered), each with a one-line summary when closed ---------- */
const GRP_DEFAULT_CLOSED = ['Processing', 'Axes'];
document.querySelectorAll('#panel > .grp').forEach(sec => { const h = sec.querySelector(':scope > h2'); if (!h || sec.querySelector('#drop')) return;
  const key = 'hfb-grp-' + h.textContent.trim(); h.setAttribute('role', 'button'); h.tabIndex = 0; h.setAttribute('aria-expanded', 'true');
  const st = document.createElement('span'); st.className = 'st'; h.appendChild(st);
  let closed = GRP_DEFAULT_CLOSED.includes(h.firstChild.textContent.trim()); try { const v = localStorage.getItem(key); if (v === '1') closed = true; else if (v === '0') closed = false; } catch (e) {}
  const set = c => { sec.classList.toggle('collapsed', c); h.setAttribute('aria-expanded', String(!c)); };
  set(closed);
  const tog = () => { const c = !sec.classList.contains('collapsed'); set(c); try { localStorage.setItem(key, c ? '1' : '0'); } catch (e) {} };
  h.addEventListener('click', tog); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } }); });
