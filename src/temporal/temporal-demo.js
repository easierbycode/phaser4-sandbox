/**
 * Temporal API pixel lab
 *
 * Sandbox viewer entry. The teaching demo itself lives at /temporal/
 * (index.html + temporal.js) so the same vanilla ES-module page can run
 * standalone or inside phaser4-view.html.
 *
 * The viewer injects this file as an inline script, so asset URLs are
 * resolved from the sandbox root (phaser4-view.html), not from this path.
 */

(function mountTemporalDemo() {
    const host = document.getElementById('phaser-example') || document.body;
    const sandboxRoot = new URL('.', window.location.href);
    const demoUrl = new URL('temporal/', sandboxRoot).href;

    host.style.display = 'block';
    host.style.alignItems = 'stretch';
    host.style.justifyContent = 'stretch';
    host.style.overflow = 'auto';
    host.style.minHeight = '70vh';
    host.innerHTML = '';

    const bar = document.createElement('div');
    bar.style.cssText = [
        'display:flex',
        'flex-wrap:wrap',
        'gap:0.6rem',
        'align-items:center',
        'justify-content:space-between',
        'margin:0 0 0.75rem',
        'font:14px/1.4 sans-serif',
        'color:#e2e8f0'
    ].join(';');
    bar.innerHTML = `
        <span>Temporal API pixel lab — world clocks, DST, PlainDate, coin-op monkey</span>
        <a href="${demoUrl}" target="_blank" rel="noopener"
           style="color:#ffcc33;border:2px solid #ffcc33;padding:6px 8px;text-decoration:none">
           Open standalone /temporal/
        </a>
    `;

    const frame = document.createElement('iframe');
    frame.src = demoUrl;
    frame.title = 'Temporal API pixel lab';
    frame.setAttribute('loading', 'eager');
    frame.style.cssText = [
        'display:block',
        'width:100%',
        'height:min(82vh, 1400px)',
        'border:0',
        'border-radius:10px',
        'background:#12081c'
    ].join(';');

    host.appendChild(bar);
    host.appendChild(frame);
})();
