import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { FavoritesController } from './favorites.controller';

@Module({
  imports: [ProductsModule],
  controllers: [FavoritesController],
})
export class FavoritesModule {}
