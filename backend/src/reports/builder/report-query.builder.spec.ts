import { BadRequestException } from '@nestjs/common';
import { ReportQueryBuilder } from './report-query.builder';

describe('ReportQueryBuilder', () => {
  it('defaults to the last 30 days grouped by day', () => {
    const q = ReportQueryBuilder.create().build();
    expect(q.groupBy).toBe('day');
    expect(Math.round((q.to.getTime() - q.from.getTime()) / 86_400_000)).toBe(30);
  });

  it('chooses grouping by period length unless set explicitly', () => {
    expect(ReportQueryBuilder.create().period('2026-01-01', '2026-04-01').build().groupBy).toBe('week');
    expect(ReportQueryBuilder.create().period('2026-01-01', '2026-12-01').build().groupBy).toBe('month');
    expect(ReportQueryBuilder.create().period('2026-01-01', '2026-12-01').groupBy('day').build().groupBy).toBe('day');
  });

  it('collects vehicles and categories and returns a frozen query', () => {
    const id = '6b16cb1f0d4437c0147ce526';
    const q = ReportQueryBuilder.create().vehicles(`${id},${id}`).withCategories('fuel,repair').build();
    expect(q.vehicleIds).toEqual([id]);
    expect(q.categories).toEqual(['fuel', 'repair']);
    expect(Object.isFrozen(q)).toBe(true);
  });

  it('rejects inconsistent input', () => {
    expect(() => ReportQueryBuilder.create().period('2026-05-01', '2026-01-01').build()).toThrow(BadRequestException);
    expect(() => ReportQueryBuilder.create().withCategories('food')).toThrow(BadRequestException);
    expect(() => ReportQueryBuilder.create().vehicles('nope').build()).toThrow(BadRequestException);
  });
});
