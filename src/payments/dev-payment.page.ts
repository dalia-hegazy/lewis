import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

@ApiExcludeController()
@Controller('dev/payments')
export class DevPaymentPage {
  @Get(':merchantRef')
  page(@Param('merchantRef') ref: string, @Res() res: Response) {
    const r = esc(ref);
    res.setHeader('Cache-Control', 'no-store');
    res.type('html')
      .send(`<!doctype html><meta charset="utf-8"><title>Mock payment ${r}</title>
<body style="font-family:system-ui;max-width:28rem;margin:3rem auto">
<h1>Mock hosted payment</h1><p>Development simulator. Reference <b>${r}</b>. No real money moves.</p>
${['captured', 'declined', 'pending']
  .map(
    (
      o,
    ) => `<form method="post" action="/api/v1/dev/payments/${encodeURIComponent(ref)}" style="display:inline">
<input type="hidden" name="outcome" value="${o}"><button style="margin:.25rem;padding:.6rem 1rem">${o === 'captured' ? 'Pay' : o === 'declined' ? 'Decline' : 'Leave pending'}</button></form>`,
  )
  .join('')}
</body>`);
  }
}
