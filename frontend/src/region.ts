export interface Region {
  kode: number;
  nama: string;
}

export interface DataPoint {
  year: number;
  value: number | null;
}

export interface IndicatorSeries {
  code: string;
  name: string;
  category: string;
  unit: string;
  data: DataPoint[];
}

export interface RegionDetail {
  kode: number;
  nama: string;
  indicators: IndicatorSeries[];
}