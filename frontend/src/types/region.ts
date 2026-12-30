export interface Region {
  kode: number;
  nama: string;
  population?: number | null;
  pop_year?: number | null;
}

export interface DataPoint {
  year: number;
  value: number | null;
}

export interface TrendSummary {
  latest_year: number;
  latest_value: number;
  yoy_change: number | null;
  period_start: number;
  period_change: number | null;
  direction: string;
}

export interface IndicatorSeries {
  code: string;
  name: string;
  category: string;
  unit: string;
  trend: TrendSummary | null;
  data: DataPoint[];
}

export interface RegionDetail {
  kode: number;
  nama: string;
  indicators: IndicatorSeries[];
}

export interface RegionInsight {
  kode: number;
  summary: string;
  cached: boolean;
  updated_at: string;
}