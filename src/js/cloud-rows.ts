const batchSize = 500;

export async function readCloudRows<T>(fetchPage: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    error: { message: string } | null;
}>): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += batchSize) {
        const { data, error } = await fetchPage(from, from + batchSize - 1);
        if (error) throw new Error(error.message);
        if (!data) throw new Error("Data akun tidak tersedia.");
        rows.push(...data);
        if (data.length < batchSize) return rows;
    }
}
