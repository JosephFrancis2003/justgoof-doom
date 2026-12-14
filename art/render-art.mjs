import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const assets = new Map([
    ['/', ['rig.html', 'text/html; charset=utf-8']],
    ['/costume-rig.js', ['costume-rig.js', 'text/javascript; charset=utf-8']],
    ['/costume-profile.jpg', ['costume-profile.jpg', 'image/jpeg']],
    ['/costume-armor.jpg', ['costume-armor.jpg', 'image/jpeg']],
    ...(existsSync(new URL('hands.json',import.meta.url)) ? [
        ['/hands.json', ['hands.json', 'application/json']], ['/hands.png', ['hands.png', 'image/png']]
    ] : [])
]);
const chrome = [
    join(process.env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe'),
    join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe')
].find(existsSync);
if (!chrome) throw new Error('Chrome or Microsoft Edge is required to render the source model.');
const profile = await mkdtemp(join(tmpdir(), 'justgoof-art-'));
const output = new Set();
let browser;
let fail;
let done;
const render = new Promise((resolve, reject) => { done = resolve; fail = reject; });
const server = createServer(async (request, response) => {
    try {
        const path = request.url;
        if (request.method === 'GET' && assets.has(path)) {
            const [file, type] = assets.get(path);
            response.writeHead(200, { 'Content-Type': type });
            response.end(await readFile(new URL(file, import.meta.url)));
            return;
        }
        if (request.method === 'POST' && ['/atlas.png', '/frames.csv', '/error'].includes(path)) {
            const chunks = [];
            for await (const chunk of request) chunks.push(chunk);
            const body = Buffer.concat(chunks);
            response.writeHead(200).end();
            if (path === '/error') {
                fail(new Error(body.toString()));
                return;
            }
            await writeFile(new URL(path.slice(1), import.meta.url), body);
            output.add(path);
            if (output.size === 2) done();
            return;
        }
        response.writeHead(404).end();
    } catch (error) {
        response.writeHead(500).end();
        fail(error);
    }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const timeout = setTimeout(() => fail(new Error('The transparent character atlas did not finish rendering.')), 103000);
try {
    browser = spawn(chrome, [
        '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking',
        '--hide-scrollbars', '--user-data-dir=' + profile, 'http://127.0.0.1:' + server.address().port + '/'
    ], { stdio: 'ignore', windowsHide: true });
    browser.on('error', fail);
    browser.on('exit', code => {
        if (output.size < 2) fail(new Error('Chromium closed before rendering the atlas (' + code + ').'));
    });
    await render;
    console.log('Rendered the transparent walk and cast poses in art/atlas.png.');
} finally {
    clearTimeout(timeout);
    if (browser) browser.kill();
    server.close();
}
