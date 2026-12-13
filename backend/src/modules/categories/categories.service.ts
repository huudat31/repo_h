import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    const categories = await this.prisma.category.findMany({
      orderBy: [{ parentId: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: { products: { where: { isPublished: true } } },
        },
      },
    });

    // Roll up descendant published product counts so parent household categories reflect real totals
    const childrenByParent = new Map<string, string[]>();
    const directCount = new Map<string, number>();
    for (const cat of categories) {
      directCount.set(cat.id, cat._count.products);
      if (cat.parentId) {
        const list = childrenByParent.get(cat.parentId) ?? [];
        list.push(cat.id);
        childrenByParent.set(cat.parentId, list);
      }
    }

    const totalFor = (id: string, seen = new Set<string>()): number => {
      if (seen.has(id)) return 0;
      seen.add(id);
      const kids = childrenByParent.get(id) ?? [];
      return (directCount.get(id) ?? 0) + kids.reduce((sum, kid) => sum + totalFor(kid, seen), 0);
    };

    return categories.map((cat) => ({
      ...cat,
      _count: {
        ...cat._count,
        products: totalFor(cat.id),
      },
    }));
  }

  async findBySlug(slug: string) {
    return this.prisma.category.findUnique({
      where: { slug },
      include: { products: { where: { isPublished: true } } },
    });
  }
}
