import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, configure } from './app.module.js';
const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.useBodyParser('json', { limit: '5mb' });
configure(app);
app.useStaticAssets('public');
app.enableShutdownHooks();
await app.listen(Number(process.env.PORT || 3000));
