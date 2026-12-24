import { Module } from '@nestjs/common';
import { FeedModule } from '../feed/feed.module.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogReader } from './catalog.reader.js';
import { CatalogService } from './catalog.service.js';

@Module({
  imports: [FeedModule],
  controllers: [CatalogController],
  providers: [CatalogReader, CatalogService],
  exports: [CatalogReader, CatalogService],
})
export class CatalogModule {}
