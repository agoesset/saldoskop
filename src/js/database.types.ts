type WalletRow = {
    id: string;
    user_id: string;
    name: string;
    owner_name: string;
    tone: "blue" | "yellow";
    opening_balance: number;
    opening_date: string;
    created_at: string;
};

type TransactionRow = {
    id: string;
    user_id: string;
    wallet_id: string | null;
    type: "income" | "expense";
    category: string;
    transaction_date: string;
    note: string;
    amount: number;
    created_at: string;
};

type InsertWithDefaults<Row, RequiredKeys extends keyof Row> =
    Pick<Row, RequiredKeys> & Partial<Omit<Row, RequiredKeys>>;

export type Database = {
    public: {
        Tables: {
            wallets: {
                Row: WalletRow;
                Insert: InsertWithDefaults<WalletRow, "name">;
                Update: Partial<WalletRow>;
                Relationships: [];
            };
            transactions: {
                Row: TransactionRow;
                Insert: InsertWithDefaults<TransactionRow, "type" | "category" | "transaction_date" | "amount">;
                Update: Partial<TransactionRow>;
                Relationships: [{
                    foreignKeyName: "transactions_user_id_wallet_id_fkey";
                    columns: ["user_id", "wallet_id"];
                    isOneToOne: false;
                    referencedRelation: "wallets";
                    referencedColumns: ["user_id", "id"];
                }];
            };
        };
        Views: {
            wallet_balances: {
                Row: { wallet_id: string | null; user_id: string | null; balance: number | null };
                Relationships: [];
            };
        };
        Functions: Record<string, never>;
        Enums: Record<string, never>;
        CompositeTypes: Record<string, never>;
    };
};
