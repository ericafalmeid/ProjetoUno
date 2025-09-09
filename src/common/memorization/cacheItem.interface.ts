export interface CacheItem {
  key: string;
  value: any;
  expiry: number;
  prev?: CacheItem;
  next?: CacheItem;
}
