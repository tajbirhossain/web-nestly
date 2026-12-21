-- Nestly schema for MariaDB / MySQL (cPanel). Safe to re-run: `npm run db:setup`, or import in phpMyAdmin.
-- Every table is { id, data json }: the record is stored as JSON so the admin and public site share one shape.

create table if not exists listings (id varchar(191) not null primary key, data json not null, created_at datetime(3) not null default current_timestamp(3)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table if not exists bookings (id varchar(191) not null primary key, data json not null, created_at datetime(3) not null default current_timestamp(3)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table if not exists inquiries (id varchar(191) not null primary key, data json not null, created_at datetime(3) not null default current_timestamp(3)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table if not exists hosts (id varchar(191) not null primary key, data json not null, created_at datetime(3) not null default current_timestamp(3)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table if not exists reviews (id varchar(191) not null primary key, data json not null, created_at datetime(3) not null default current_timestamp(3)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table if not exists posts (id varchar(191) not null primary key, data json not null, created_at datetime(3) not null default current_timestamp(3)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
create table if not exists settings (id varchar(191) not null primary key, data json not null, created_at datetime(3) not null default current_timestamp(3)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin;
