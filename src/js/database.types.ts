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

type WalletTransferRow = Pick<TransactionRow, "id" | "user_id" | "transaction_date" | "note" | "amount" | "created_at"> & {
    from_wallet_id: string;
    to_wallet_id: string;
};

type CategoryRow = Pick<TransactionRow, "user_id" | "type" | "created_at"> & {
    id: string;
    name: string;
    icon: string;
    archived: boolean;
};

type InsertWithDefaults<Row, RequiredKeys extends keyof Row> =
    Pick<Row, RequiredKeys> & Partial<Omit<Row, RequiredKeys>>;

export type Database = {
    public: {
        Tables: {
            categories: {
                Row: CategoryRow;
                Insert: InsertWithDefaults<CategoryRow, "id" | "type" | "name" | "icon">;
                Update: Partial<Pick<CategoryRow, "name" | "icon" | "archived">>;
                Relationships: [];
            };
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
            wallet_transfers: {
                Row: WalletTransferRow;
                Insert: InsertWithDefaults<WalletTransferRow, "from_wallet_id" | "to_wallet_id" | "transaction_date" | "amount">;
                Update: Partial<WalletTransferRow>;
                Relationships: [{
                    foreignKeyName: "wallet_transfers_user_id_from_wallet_id_fkey";
                    columns: ["user_id", "from_wallet_id"];
                    isOneToOne: false;
                    referencedRelation: "wallets";
                    referencedColumns: ["user_id", "id"];
                }, {
                    foreignKeyName: "wallet_transfers_user_id_to_wallet_id_fkey";
                    columns: ["user_id", "to_wallet_id"];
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
