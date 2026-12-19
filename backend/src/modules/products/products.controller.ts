import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CatalogScopeQueryDto, CompareProductsQueryDto, ListProductsQueryDto } from './products.dto';
import { ProductsService } from './products.service';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('facets')
  getFacets(@Query() query: CatalogScopeQueryDto) {
    return this.productsService.getFacets(query.categoryId);
  }

  @Get('compare')
  compare(@Query() query: CompareProductsQueryDto) {
    return this.productsService.compare(query.ids?.split(',').filter(Boolean) ?? []);
  }

  @Get()
  findAll(@Query() query: ListProductsQueryDto) {
    return this.productsService.findAll(query);
  }

  @Get('slug/:slug')
  findBySlug(@Param('slug') slug: string) {
    return this.productsService.findBySlug(slug);
  }
}
