<p align="center"><a href="https://mrzroot.github.io/mcptape/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/mrz-banner-dark.svg"><img src=".github/assets/mrz-banner-light.svg" alt="mcptape (ام‌سی‌پی‌تیپ): MCP VCR & chaos proxy" width="100%"></picture></a></p>

# mcptape (ام‌سی‌پی‌تیپ)

> **ضبط‌کننده قطعی (VCR)، بازپخش آفلاین، شبیه‌ساز خطای Chaos و تشخیص تغییر اسکیما برای سرورهای MCP**

[English](README.md) · [دموی تعاملی و مستندات](https://mrzroot.github.io/mcptape/)

ایجنت‌های کدنویسی هوش مصنوعی (مثل Claude Code، Cursor، Gemini CLI و Codex) از طریق `stdio` با سرورهای MCP گفتگو می‌کنند. تست این اتصال‌ها در CI بدون سرور زنده پرهزینه، کند و ناپایدار است.

`mcptape` ترافیک واقعی JSON-RPC 2.0 را در فایل‌های `.tape.jsonl` ضبط می‌کند، آن‌ها را کاملاً آفلاین به عنوان یک سرور MCP واقعی بازپخش می‌کند، خطاهای کنترل‌شده (Chaos) تزریق می‌کند تا تاب‌آوری ایجنت را بسنجید، و تغییرات شکننده در اسکیمای ابزارها (`tools/list`) را پیش از انتشار شکار می‌کند.

استودیوی مرورگر اسکیمای دو کاست را مقایسه می‌کند و متد، وضعیت پاسخ و زمان ثبت‌شدهٔ هر درخواست را نشان می‌دهد. با کنترل بازپخش می‌توانید موقعیت یکسان را در هر دو ضبط دنبال کنید.

## قابلیت‌ها

- **بدون هیچ وابستگی اجرایی** (Node.js 18+ به همراه فایل تایپ TypeScript).
- پشتیبانی از هر دو فرمت **NDJSON** و **`Content-Length`**.
- **بازپخش آفلاین در CI** بدون نیاز به اینترنت، کلید API یا هزینه مدل.
- **تزریق خطای تکرارپذیر (`--seed`)**: حالت‌های `latency`، `error`، `malformed`، `drop` و `truncate` روی کل سرور یا یک ابزار خاص (`--tool`).
- **تشخیص تغییر اسکیما (`diff`)**: خروج با کد `1` در صورت حذف ابزار، اضافه شدن پارامتر اجباری، حذف پارامتر یا تغییر نوع داده.

## شروع سریع

```bash
# ۱. ضبط یک سشن واقعی MCP
mcptape record --out fixtures/session.tape.jsonl -- node my-mcp-server.js

# ۲. بازپخش آفلاین در تست‌ها
mcptape replay fixtures/session.tape.jsonl

# ۳. تست تاب‌آوری با تزریق خطا یا تأخیر روی یک ابزار
mcptape replay fixtures/session.tape.jsonl --chaos error --fail-rate 0.5 --tool lookup_user

# ۴. مقایسه اسکیمای دو نسخه و بررسی تغییرات شکننده
mcptape diff fixtures/v1.tape.jsonl fixtures/v2.tape.jsonl --json
```

## مجوز

[MIT](LICENSE)
