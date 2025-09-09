import { CacheItem } from './cacheItem.interface';

class LRUCache {
  private max: number;
  private maxAge: number;
  public cache: Map<string, CacheItem>;
  private head?: CacheItem;
  private tail?: CacheItem;

  constructor(max: number, maxAge: number) {
    this.max = max;
    this.maxAge = maxAge;
    this.cache = new Map();
  }

  get(key: string) {
    const item = this.cache.get(key);
    if (!item) return null;

    if (Date.now() > item.expiry) {
      this.remove(item);
      return null;
    }

    item.expiry = Date.now() + this.maxAge;
    this.moveToHead(item);
    return item.value;
  }

  set(key: string, value: any) {
    let item = this.cache.get(key);

    if (item) {
      item.value = value;
      item.expiry = Date.now() + this.maxAge;
      this.moveToHead(item);
    } else {
      item = { key, value, expiry: Date.now() + this.maxAge };
      this.cache.set(key, item);
      this.addToHead(item);

      if (this.cache.size > this.max) {
        this.remove(this.tail!);
      }
    }
  }

  private moveToHead(item: CacheItem) {
    if (item === this.head) return;
    this.removeFromList(item);
    this.addToHead(item);
  }

  private addToHead(item: CacheItem) {
    item.next = this.head;
    item.prev = undefined;
    if (this.head) this.head.prev = item;
    this.head = item;
    if (!this.tail) this.tail = item;
  }

  private removeFromList(item: CacheItem) {
    if (item.prev) item.prev.next = item.next;
    if (item.next) item.next.prev = item.prev;
    if (item === this.head) this.head = item.next;
    if (item === this.tail) this.tail = item.prev;
  }

  private remove(item: CacheItem) {
    this.cache.delete(item.key);
    this.removeFromList(item);
  }
}

export const globalCache = new LRUCache(50, 30000);
