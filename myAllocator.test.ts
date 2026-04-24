import { MyAllocator } from "./myAllocator";

describe("MyAllocator", () => {
    // -------------------------------------------------------
    // allocate
    // -------------------------------------------------------
    describe("allocate", () => {
        test("初期状態で allocate するとアドレス 0 が返る", () => {
            const allocator = new MyAllocator(16);
            expect(allocator.allocate(4)).toBe(0);
        });

        test("2回 allocate すると2つ目は直後のアドレスが返る", () => {
            const allocator = new MyAllocator(16);
            allocator.allocate(4); // address 0
            expect(allocator.allocate(6)).toBe(4);
        });

        test("ヒープ全体ちょうどのサイズを allocate できる", () => {
            const allocator = new MyAllocator(8);
            expect(allocator.allocate(8)).toBe(0);
        });

        test("空き領域が足りない場合は -1 が返る", () => {
            const allocator = new MyAllocator(8);
            allocator.allocate(6); // 残り 2
            expect(allocator.allocate(4)).toBe(-1);
        });

        test("ヒープが空の状態で allocate すると -1 が返る", () => {
            const allocator = new MyAllocator(4);
            allocator.allocate(4); // 全部使用
            expect(allocator.allocate(1)).toBe(-1);
        });

        test("ブロック分割: allocate 後に残りが新しい空きブロックになる", () => {
            const allocator = new MyAllocator(16);
            allocator.allocate(4);
            // 残り 12 あるので size=12 の allocate が成功するはず
            expect(allocator.allocate(12)).toBe(4);
        });
    });

    // -------------------------------------------------------
    // deallocate
    // -------------------------------------------------------
    describe("deallocate", () => {
        test("deallocate 後に同じアドレスへ再 allocate できる", () => {
            const allocator = new MyAllocator(16);
            const addr = allocator.allocate(4);
            allocator.deallocate(addr);
            expect(allocator.allocate(4)).toBe(addr);
        });

        test("deallocate で解放した領域（size=4）に size=2 を allocate すると分割される", () => {
            const allocator = new MyAllocator(8);
            const addr = allocator.allocate(4); // address 0
            allocator.allocate(4);              // address 4（埋める）
            allocator.deallocate(addr);          // address 0 を解放

            const newAddr = allocator.allocate(2);
            expect(newAddr).toBe(0);
            // 残り 2 があるので、さらに size=2 の allocate が成功するはず
            expect(allocator.allocate(2)).toBe(2);
        });

        test("存在しないアドレスを deallocate してもクラッシュしない", () => {
            const allocator = new MyAllocator(8);
            expect(() => allocator.deallocate(99)).not.toThrow();
        });

        test("同じアドレスを二重 deallocate してもクラッシュしない", () => {
            const allocator = new MyAllocator(8);
            const addr = allocator.allocate(4);
            allocator.deallocate(addr);
            expect(() => allocator.deallocate(addr)).not.toThrow();
        });
    });

    // -------------------------------------------------------
    // Coalescing（隣接ブロック合体）
    // -------------------------------------------------------
    describe("Coalescing", () => {
        test("後ろの空きブロックと合体する", () => {
            // [used:4][free:12] → deallocate(0) → [free:16]
            const allocator = new MyAllocator(16);
            const a = allocator.allocate(4);
            allocator.deallocate(a);
            // 合体していれば size=16 の allocate が成功するはず
            expect(allocator.allocate(16)).toBe(0);
        });

        test("前の空きブロックと合体する", () => {
            // [free:4][used:4][free:8] → deallocate(4) → [free:16]
            const allocator = new MyAllocator(16);
            const a = allocator.allocate(4); // 0
            const b = allocator.allocate(4); // 4
            allocator.deallocate(a);         // 0 を先に解放 → [free:4][used:4][free:8]
            allocator.deallocate(b);         // 4 を解放 → 前(0)と合体 → [free:8][free:8]
            //                                  さらに後ろの free:8 とも合体 → [free:16]
            expect(allocator.allocate(16)).toBe(0);
        });

        test("前後の空きブロックと同時に合体する（サンドイッチ合体）", () => {
            // [free:4][used:4][free:8] → deallocate(4) で前後と合体
            const allocator = new MyAllocator(16);
            allocator.allocate(4); // 0 (後でdeallocateせずfreeListに残す)
            const b = allocator.allocate(4); // 4
            // allocate(4) で [used:4][used:4][free:8]
            // 先頭を deallocate → [free:4][used:4][free:8]
            allocator.deallocate(0);
            // 中央を deallocate → 前(free:4)・後(free:8) と合体 → [free:16]
            allocator.deallocate(b);
            expect(allocator.allocate(16)).toBe(0);
        });

        test("合体後は空きブロック数が減る（断片化が解消される）", () => {
            const allocator = new MyAllocator(12);
            const a = allocator.allocate(4); // 0
            const b = allocator.allocate(4); // 4
            allocator.allocate(4);           // 8（使用中のまま）
            allocator.deallocate(a);
            allocator.deallocate(b);
            // a と b が合体して [free:8][used:4] になるはず
            // size=8 の allocate が成功する
            expect(allocator.allocate(8)).toBe(0);
        });
    });

    // -------------------------------------------------------
    // First-fit の挙動
    // -------------------------------------------------------
    describe("First-fit アルゴリズム", () => {
        test("先頭の空きブロックを優先して使う", () => {
            const allocator = new MyAllocator(16);
            const a = allocator.allocate(4); // 0
            const b = allocator.allocate(4); // 4
            allocator.allocate(4);           // 8
            allocator.deallocate(a);         // 0 を解放（先頭に空き）
            allocator.deallocate(b);         // 4 を解放

            // First-fit なので先頭 (0) が選ばれる（a と b は Coalescing で合体済み）
            expect(allocator.allocate(4)).toBe(0);
        });
    });
});
