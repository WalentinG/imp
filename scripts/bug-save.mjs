// Запись партии из Issue «Сообщить об ошибке»: node scripts/bug-save.mjs <номер Issue> > save.json
// Дальше — loadParty(save.json) в тесте или localStorage 'imp-party' в браузере, и кнопка «Продолжить».
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';

const number = process.argv[2];
if (!/^\d+$/.test(number ?? '')) throw new Error('нужен номер Issue: node scripts/bug-save.mjs 12');
const texts = JSON.parse(execFileSync('gh', ['api', `repos/WalentinG/imp/issues/${number}/comments`, '--jq', '[.[].body]'], { encoding: 'utf8' }));
const body = execFileSync('gh', ['api', `repos/WalentinG/imp/issues/${number}`, '--jq', '.body'], { encoding: 'utf8' });
const packed = [body, ...texts].map((t) => /imp-save:([A-Za-z0-9+/=\s]+)/.exec(t ?? '')?.[1]).find(Boolean);
if (!packed) throw new Error(`в Issue ${number} нет записи партии (метка imp-save:)`);
process.stdout.write(gunzipSync(Buffer.from(packed.replace(/\s/g, ''), 'base64')).toString('utf8'));
