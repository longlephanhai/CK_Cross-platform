import { getVnProvincesBaseUrl } from '@/config/env';

export interface VnWard {
  code: number;
  name: string;
  division_type: string;
  codename: string;
  district_code: number;
}

export interface VnDistrict {
  code: number;
  name: string;
  division_type: string;
  codename: string;
  province_code: number;
  wards?: VnWard[];
}

export interface VnProvince {
  code: number;
  name: string;
  division_type: string;
  codename: string;
  phone_code: number;
  districts?: VnDistrict[];
}

const REQUEST_TIMEOUT_MS = 8000;

let provincesCache: VnProvince[] | null = null;
const districtsCache = new Map<number, VnDistrict[]>();
const wardsCache = new Map<number, VnWard[]>();

export function normalizeVnText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Không tải được dữ liệu hành chính (HTTP ${response.status})`);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Kết nối tới provinces.open-api.vn bị quá thời gian. Vui lòng thử lại hoặc nhập tay.');
    }
    throw error instanceof Error
      ? error
      : new Error('Không thể tải dữ liệu tỉnh/huyện từ provinces.open-api.vn');
  } finally {
    clearTimeout(timer);
  }
}

export const vnProvincesApi = {
  async getProvinces(): Promise<VnProvince[]> {
    if (provincesCache) {
      return provincesCache;
    }
    const data = await fetchJson<VnProvince[]>(`${getVnProvincesBaseUrl()}/p/`);
    provincesCache = Array.isArray(data) ? data : [];
    return provincesCache;
  },

  async getDistricts(provinceCode: number): Promise<VnDistrict[]> {
    const cached = districtsCache.get(provinceCode);
    if (cached) {
      return cached;
    }
    const data = await fetchJson<VnProvince>(`${getVnProvincesBaseUrl()}/p/${provinceCode}?depth=2`);
    const districts = Array.isArray(data?.districts) ? data.districts : [];
    districtsCache.set(provinceCode, districts);
    return districts;
  },

  async getWards(districtCode: number): Promise<VnWard[]> {
    const cached = wardsCache.get(districtCode);
    if (cached) {
      return cached;
    }
    const data = await fetchJson<VnDistrict>(`${getVnProvincesBaseUrl()}/d/${districtCode}?depth=2`);
    const wards = Array.isArray(data?.wards) ? data.wards : [];
    wardsCache.set(districtCode, wards);
    return wards;
  },
};
