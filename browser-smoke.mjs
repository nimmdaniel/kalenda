import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { previewHandler } from './preview-handler.mjs';

async function waitFor(check, label) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const value = await check();
    if (value) return value;
    await delay(150);
  }
  throw new Error('Zeitüberschreitung: ' + label);
}

async function bookingInChromium(url) {
  const profile = await mkdtemp(join(tmpdir(), 'kalenda-browser-'));
  const browser = spawn('chromium', [
    '--headless', '--no-sandbox', '--disable-gpu', '--disable-background-networking',
    '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile,
    'about:blank',
  ], { stdio: 'ignore' });
  let ws;
  try {
    const portFile = await waitFor(() => readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null), 'Chromium');
    const targets = await (await fetch('http://127.0.0.1:' + portFile.split('\n')[0] + '/json/list')).json();
    ws = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
    await once(ws, 'open');
    let nextId = 0;
    async function send(method, params) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          ws.removeEventListener('message', onMessage);
          reject(new Error('Chromium: ' + method));
        }, 5000);
        function onMessage(event) {
          const message = JSON.parse(event.data);
          if (message.id !== id) return;
          clearTimeout(timer);
          ws.removeEventListener('message', onMessage);
          if (message.error) reject(new Error(message.error.message));
          else resolve(message.result);
        }
        ws.addEventListener('message', onMessage);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? expression);
      return result.result.value;
    };
    const click = (selector) => waitFor(() => evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      if (!element || element.disabled) return false;
      element.click();
      return true;
    })()`), selector);

    await send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Vienna' });
    await send('Page.navigate', { url });
    await click('.kalenda-rdp-mod-available button, button.kalenda-rdp-mod-available');
    await click('.kalenda-slot-list button[role="option"]');
    await click('.kalenda-booking-sticky button');
    await waitFor(() => evaluate("Boolean(document.querySelector('#guest-email'))"), 'Gastformular');
    await evaluate(`(() => {
      for (const [id, value] of [['guest-name', 'Browser Gast'], ['guest-email', 'browser@example.com']]) {
        const input = document.getElementById(id);
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      document.getElementById('privacy').click();
    })()`);
    await click('button[type="submit"][form="kalenda-booking-form"]');
    const confirmation = await waitFor(
      () => evaluate("document.querySelector('#kalenda-confirm-title')?.textContent?.trim()"),
      'Buchungsbestätigung im Browser',
    );
    return confirmation;
  } finally {
    ws?.close();
    browser.kill();
    await once(browser, 'exit').catch(() => {});
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

export async function verifyKalendaBrowser(db, calendar, kind, options, uiOrigin, delivery) {
  const server = createServer(previewHandler({ db, calendar, kind, options, uiOrigin, delivery }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const confirmation = await bookingInChromium('http://127.0.0.1:' + server.address().port + '/b/' + kind.slug);
    const appointment = await db.appointment.findFirst({ where: { calendarId: calendar.id, clientEmail: 'browser@example.com' } });
    assert.equal(appointment?.status, 'CONFIRMED');
    console.log(JSON.stringify({ browser: 'Chromium', confirmation, databaseStatus: appointment.status }));
    return appointment;
  } finally {
    server.close();
    await once(server, 'close');
  }
}
