// FIFO: every operation starts after the previous operation settles.
class SerialQueue {
    constructor() {
        this.tail = Promise.resolve();
    }

    run(operation) {
        const result = this.tail.then(operation);
        // A failed operation must not poison the queue.
        this.tail = result.catch(() => {});
        return result;
    }
}

if (typeof module !== "undefined") module.exports = SerialQueue;
