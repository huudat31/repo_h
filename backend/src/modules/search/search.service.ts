import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@elastic/elasticsearch';

@Injectable()
export class SearchService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SearchService.name);
  private esClient: Client | null = null;
  private isAvailable = false;
  private readonly INDEX_NAME = 'ecommerce_products';

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const node = this.configService.get<string>('ELASTICSEARCH_NODE');
    if (node) void this.connect(node);
  }

  async onModuleDestroy() {
    await this.esClient?.close();
  }

  private async connect(node: string) {
    try {
      this.esClient = new Client({ node, requestTimeout: 2500, maxRetries: 0 });
      const ping = await this.esClient.ping();
      if (ping) {
        this.isAvailable = true;
        this.logger.log('Đã kết nối Elasticsearch.');
        await this.createIndexIfNotExists();
      }
    } catch {
      this.logger.warn('Elasticsearch chưa sẵn sàng.');
    }
  }

  private async createIndexIfNotExists() {
    if (!this.esClient || !this.isAvailable) return;
    try {
      const exists = await this.esClient.indices.exists({ index: this.INDEX_NAME });
      if (!exists) {
        await this.esClient.indices.create({
          index: this.INDEX_NAME,
          body: {
            settings: {
              analysis: {
                analyzer: {
                  vi_folding: {
                    type: 'custom',
                    tokenizer: 'standard',
                    filter: ['lowercase', 'asciifolding'],
                  },
                },
              },
            },
            mappings: {
              properties: {
                id: { type: 'keyword' },
                name: { type: 'text', analyzer: 'vi_folding' },
                slug: { type: 'keyword' },
                categoryName: { type: 'text', analyzer: 'vi_folding' },
                price: { type: 'double' },
                description: { type: 'text', analyzer: 'vi_folding' },
                specs: { type: 'object', dynamic: true },
              },
            },
          },
        });
        this.logger.log(`Created index ${this.INDEX_NAME}`);
      }
    } catch {
      this.logger.warn('Không tạo được chỉ mục Elasticsearch.');
    }
  }

  async indexProduct(product: any) {
    if (!this.esClient || !this.isAvailable) return;
    try {
      await this.esClient.index({
        index: this.INDEX_NAME,
        id: product.id,
        document: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          categoryName: product.category?.name || '',
          price: product.price,
          description: product.description,
          specs: product.specs || {},
        },
      });
    } catch {
      this.logger.warn('Không lập được chỉ mục sản phẩm.');
    }
  }

  async removeProduct(productId: string) {
    if (!this.esClient || !this.isAvailable) return;
    try {
      await this.esClient.delete({
        index: this.INDEX_NAME,
        id: productId,
      });
    } catch {
      this.logger.warn('Không xóa được sản phẩm khỏi chỉ mục.');
    }
  }

  async search(query: string, minPrice?: number, maxPrice?: number): Promise<string[] | null> {
    if (!this.esClient || !this.isAvailable) return null;

    try {
      const must: any[] = [];

      if (query) {
        must.push({
          multi_match: {
            query,
            fields: ['name^3', 'description', 'categoryName^2'],
            fuzziness: 'AUTO',
          },
        });
      }

      const filter: any[] = [];
      if (minPrice !== undefined || maxPrice !== undefined) {
        const range: any = {};
        if (minPrice !== undefined) range.gte = minPrice;
        if (maxPrice !== undefined) range.lte = maxPrice;
        filter.push({ range: { price: range } });
      }

      const response = await this.esClient.search({
        index: this.INDEX_NAME,
        size: 100,
        query: {
          bool: {
            must: must.length > 0 ? must : [{ match_all: {} }],
            filter,
          },
        },
      });

      return response.hits.hits.map((hit: any) => hit._source.id);
    } catch {
      this.logger.warn('Không tìm kiếm được qua Elasticsearch.');
      return null;
    }
  }
}
