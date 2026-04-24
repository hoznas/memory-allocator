type Header = {
    address: number;
    size: number;
    isUsed: boolean;
};

class MyAllocator {
    private heap: number[];
    private freeList: Header[];

    constructor(totalSize: number) {
        this.heap = new Array<number>(totalSize);
        this.freeList = [{ address: 0, size: totalSize, isUsed: false }];
    }

    allocate(size: number): number {
        // First-fit: 先頭から走査し、isUsed==false かつ十分なサイズのブロックを探す
        for (const block of this.freeList) {
            if (!block.isUsed && block.size >= size) {
                const allocatedAddress = block.address;

                if (block.size > size) {
                    // 残りを新しい空きブロックとして分割
                    const remainingBlock: Header = {
                        address: block.address + size,
                        size: block.size - size,
                        isUsed: false,
                    };
                    // 現在のブロックの直後に挿入
                    const index = this.freeList.indexOf(block);
                    this.freeList.splice(index + 1, 0, remainingBlock);
                }

                block.size = size;
                block.isUsed = true;

                return allocatedAddress;
            }
        }

        // 空き領域が見つからなかった
        return -1;
    }

    deallocate(address: number): void {
        const block = this.freeList.find((b) => b.address === address);
        if (block === undefined) {
            console.error(`deallocate: address ${address} not found`);
            return;
        }
        if (!block.isUsed) {
            console.warn(`deallocate: address ${address} is already free`);
            return;
        }
        block.isUsed = false;

        // Coalescing: 隣接する空きブロックを合体させる
        // freeList はアドレス順に並んでいるので、前後を確認する
        let index = this.freeList.indexOf(block);

        // 後ろのブロックと合体
        const next = this.freeList[index + 1];
        if (next !== undefined && !next.isUsed && block.address + block.size === next.address) {
            block.size += next.size;
            this.freeList.splice(index + 1, 1);
        }

        // 前のブロックと合体（後ろを先に処理したので index はまだ有効）
        const prev = this.freeList[index - 1];
        if (prev !== undefined && !prev.isUsed && prev.address + prev.size === block.address) {
            prev.size += block.size;
            this.freeList.splice(index, 1);
        }
    }

    // デバッグ用: FreeListの状態を表示
    dump(): void {
        console.log("=== FreeList ===");
        for (const block of this.freeList) {
            console.log(
                `  address: ${block.address}, size: ${block.size}, isUsed: ${block.isUsed}`
            );
        }
    }
}

export { MyAllocator };

// --- 動作確認 ---

const allocator = new MyAllocator(16);
console.log("初期状態");
allocator.dump();

const a = allocator.allocate(4);
console.log(`\nallocate(4) => address: ${a}`);
allocator.dump();

const b = allocator.allocate(6);
console.log(`\nallocate(6) => address: ${b}`);
allocator.dump();

const c = allocator.allocate(3);
console.log(`\nallocate(3) => address: ${c}`);
allocator.dump();

// 空き領域不足（残り3しかないのに4要求）
const d = allocator.allocate(4);
console.log(`\nallocate(4) => address: ${d} (失敗のはず: -1)`);
allocator.dump();

allocator.deallocate(a);
console.log(`\ndeallocate(${a})`);
allocator.dump();

// 解放した領域(size=4)に再割り当て
const e = allocator.allocate(2);
console.log(`\nallocate(2) => address: ${e}`);
allocator.dump();
