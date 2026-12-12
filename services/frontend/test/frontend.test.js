const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = path.join(__dirname, '../src');

test('frontend contains customer and item inputs', () => {
    const html = fs.readFileSync(
        path.join(src, 'index.html'),
        'utf8'
    );

    assert.match(html, /id="customer"/);
    assert.match(html, /id="item"/);
});

test('frontend contains the place order button', () => {
    const html = fs.readFileSync(
        path.join(src, 'index.html'),
        'utf8'
    );

    assert.match(html, /Place Order/i);
});

test('frontend loads orders and submits them to the API', () => {
    const app = fs.readFileSync(
        path.join(src, 'app.js'),
        'utf8'
    );

    assert.match(app, /fetch\(API\s*\+\s*['"]\/orders['"]\)/);
    assert.match(app, /method:\s*['"]POST['"]/);
    assert.match(app, /setInterval\(loadOrders,\s*5000\)/);
});
