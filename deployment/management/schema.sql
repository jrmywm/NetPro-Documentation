--
-- PostgreSQL database dump
--


-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: enum_npb_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_npb_status AS ENUM (
    'Active',
    'Inactive'
);


--
-- Name: enum_ps_blocked_list_category; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_ps_blocked_list_category AS ENUM (
    'Social Media',
    'News',
    'Education',
    'Entertainment',
    'Shopping',
    'Finance',
    'Health',
    'Sports',
    'Technology',
    'Other'
);


--
-- Name: enum_ps_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enum_ps_status AS ENUM (
    'Active',
    'Inactive'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: config_data; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.config_data (
    "configId" uuid NOT NULL,
    "maxPacketLen" integer NOT NULL,
    "rxRingSize" integer NOT NULL,
    "txRingSize" integer NOT NULL,
    "numMbufs" integer NOT NULL,
    "mbufCacheSize" integer NOT NULL,
    "burstSize" integer NOT NULL,
    "maxTcpPayloadLen" integer NOT NULL,
    "npbId" uuid NOT NULL,
    "psId" uuid NOT NULL,
    hostname character varying(255) NOT NULL,
    "statFile" character varying(255) NOT NULL,
    "statFileExt" character varying(255) NOT NULL,
    "timerPeriodStats" integer NOT NULL,
    "timerPeriodSend" integer NOT NULL
);


--
-- Name: netpro_bulk_policy_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.netpro_bulk_policy_events (
    event_id uuid NOT NULL,
    policy_id uuid NOT NULL,
    kind text NOT NULL,
    payload jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    published_at timestamp with time zone,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text,
    CONSTRAINT netpro_bulk_policy_events_kind_check CHECK ((kind = ANY (ARRAY['create'::text, 'delete'::text])))
);


--
-- Name: netpro_bulk_policy_keys; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.netpro_bulk_policy_keys (
    source_key character varying(120) NOT NULL,
    domain character varying(253) NOT NULL,
    policy_id uuid NOT NULL,
    request_payload jsonb NOT NULL,
    created_by_source boolean NOT NULL
);


--
-- Name: netpro_csv_failures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.netpro_csv_failures (
    job_id uuid NOT NULL,
    row_number integer NOT NULL,
    domain text NOT NULL,
    error_message text NOT NULL
);


--
-- Name: netpro_csv_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.netpro_csv_jobs (
    id uuid NOT NULL,
    owner_id text NOT NULL,
    filename text NOT NULL,
    input_path text NOT NULL,
    sha256 text NOT NULL,
    source_key text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    error_phase text,
    error_message text,
    total_records integer DEFAULT 0 NOT NULL,
    processed_records integer DEFAULT 0 NOT NULL,
    valid_records integer DEFAULT 0 NOT NULL,
    duplicate_records integer DEFAULT 0 NOT NULL,
    invalid_records integer DEFAULT 0 NOT NULL,
    activated_records integer DEFAULT 0 NOT NULL,
    owned_records integer DEFAULT 0 NOT NULL,
    activation_cursor text,
    removal_ids jsonb,
    batch_size integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: netpro_csv_rows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.netpro_csv_rows (
    job_id uuid NOT NULL,
    domain character varying(253) NOT NULL,
    payload jsonb NOT NULL,
    row_number integer NOT NULL
);


--
-- Name: npb; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.npb (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    location character varying(255) NOT NULL,
    status public.enum_npb_status DEFAULT 'Inactive'::public.enum_npb_status NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: npb_heartbeat; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.npb_heartbeat (
    heartbeat_id integer NOT NULL,
    npb_id uuid NOT NULL,
    "time" timestamp with time zone NOT NULL
);


--
-- Name: npb_heartbeat_heartbeat_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.npb_heartbeat_heartbeat_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: npb_heartbeat_heartbeat_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.npb_heartbeat_heartbeat_id_seq OWNED BY public.npb_heartbeat.heartbeat_id;


--
-- Name: npb_packet; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.npb_packet (
    packet_id integer NOT NULL,
    npb_id uuid NOT NULL,
    http_count integer NOT NULL,
    https_count integer NOT NULL,
    no_match integer NOT NULL,
    rx_i_count integer NOT NULL,
    tx_i_count integer NOT NULL,
    rx_i_size integer NOT NULL,
    tx_i_size integer NOT NULL,
    rx_i_drop integer NOT NULL,
    rx_i_error integer NOT NULL,
    tx_i_error integer NOT NULL,
    rx_i_mbuf integer NOT NULL,
    rx_o_http_count integer NOT NULL,
    tx_o_http_count integer NOT NULL,
    rx_o_http_size integer NOT NULL,
    tx_o_http_size integer NOT NULL,
    rx_o_http_drop integer NOT NULL,
    rx_o_http_error integer NOT NULL,
    tx_o_http_error integer NOT NULL,
    rx_o_http_mbuf integer NOT NULL,
    rx_o_tls_count integer NOT NULL,
    tx_o_tls_count integer NOT NULL,
    rx_o_tls_size integer NOT NULL,
    tx_o_tls_size integer NOT NULL,
    rx_o_tls_drop integer NOT NULL,
    rx_o_tls_error integer NOT NULL,
    tx_o_tls_error integer NOT NULL,
    rx_o_tls_mbuf integer NOT NULL,
    "time" timestamp with time zone NOT NULL,
    throughput_i integer NOT NULL,
    throughput_o_http integer NOT NULL,
    throughput_o_tls integer NOT NULL,
    service_time double precision NOT NULL
);


--
-- Name: npb_packet_packet_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.npb_packet_packet_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: npb_packet_packet_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.npb_packet_packet_id_seq OWNED BY public.npb_packet.packet_id;


--
-- Name: ps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ps (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    location character varying(255) NOT NULL,
    status public.enum_ps_status DEFAULT 'Inactive'::public.enum_ps_status NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: ps_blocked_list; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ps_blocked_list (
    id uuid NOT NULL,
    name character varying(255) NOT NULL,
    domain character varying(255) NOT NULL,
    ip_add character varying(255),
    hit_count integer DEFAULT 0 NOT NULL,
    category public.enum_ps_blocked_list_category NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: ps_heartbeat; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ps_heartbeat (
    heartbeat_id integer NOT NULL,
    ps_id uuid NOT NULL,
    "time" timestamp with time zone NOT NULL
);


--
-- Name: ps_heartbeat_heartbeat_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ps_heartbeat_heartbeat_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ps_heartbeat_heartbeat_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ps_heartbeat_heartbeat_id_seq OWNED BY public.ps_heartbeat.heartbeat_id;


--
-- Name: ps_packet; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ps_packet (
    packet_id integer NOT NULL,
    ps_id uuid NOT NULL,
    "rstClient" integer NOT NULL,
    "rstServer" integer NOT NULL,
    rx_i_http_count integer NOT NULL,
    tx_i_http_count integer NOT NULL,
    rx_i_http_size integer NOT NULL,
    tx_i_http_size integer NOT NULL,
    rx_i_http_drop integer NOT NULL,
    rx_i_http_error integer NOT NULL,
    tx_i_http_error integer NOT NULL,
    rx_i_http_mbuf integer NOT NULL,
    rx_i_tls_count integer NOT NULL,
    tx_i_tls_count integer NOT NULL,
    rx_i_tls_size integer NOT NULL,
    tx_i_tls_size integer NOT NULL,
    rx_i_tls_drop integer NOT NULL,
    rx_i_tls_error integer NOT NULL,
    tx_i_tls_error integer NOT NULL,
    rx_i_tls_mbuf integer NOT NULL,
    rx_o_count integer NOT NULL,
    tx_o_count integer NOT NULL,
    rx_o_size integer NOT NULL,
    tx_o_size integer NOT NULL,
    rx_o_drop integer NOT NULL,
    rx_o_error integer NOT NULL,
    tx_o_error integer NOT NULL,
    rx_o_mbuf integer NOT NULL,
    "time" timestamp with time zone NOT NULL,
    rx_i_http_throughput integer NOT NULL,
    rx_i_tls_throughput integer NOT NULL,
    tx_o_throughput integer NOT NULL
);


--
-- Name: ps_packet_packet_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ps_packet_packet_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ps_packet_packet_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ps_packet_packet_id_seq OWNED BY public.ps_packet.packet_id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid NOT NULL,
    email character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    password character varying(255) NOT NULL
);


--
-- Name: npb_heartbeat heartbeat_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.npb_heartbeat ALTER COLUMN heartbeat_id SET DEFAULT nextval('public.npb_heartbeat_heartbeat_id_seq'::regclass);


--
-- Name: npb_packet packet_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.npb_packet ALTER COLUMN packet_id SET DEFAULT nextval('public.npb_packet_packet_id_seq'::regclass);


--
-- Name: ps_heartbeat heartbeat_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps_heartbeat ALTER COLUMN heartbeat_id SET DEFAULT nextval('public.ps_heartbeat_heartbeat_id_seq'::regclass);


--
-- Name: ps_packet packet_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps_packet ALTER COLUMN packet_id SET DEFAULT nextval('public.ps_packet_packet_id_seq'::regclass);


--
-- Name: config_data config_data_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.config_data
    ADD CONSTRAINT config_data_pkey PRIMARY KEY ("configId");


--
-- Name: netpro_bulk_policy_events netpro_bulk_policy_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_bulk_policy_events
    ADD CONSTRAINT netpro_bulk_policy_events_pkey PRIMARY KEY (event_id);


--
-- Name: netpro_bulk_policy_events netpro_bulk_policy_events_policy_id_kind_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_bulk_policy_events
    ADD CONSTRAINT netpro_bulk_policy_events_policy_id_kind_key UNIQUE (policy_id, kind);


--
-- Name: netpro_bulk_policy_keys netpro_bulk_policy_keys_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_bulk_policy_keys
    ADD CONSTRAINT netpro_bulk_policy_keys_pkey PRIMARY KEY (source_key, domain);


--
-- Name: netpro_csv_failures netpro_csv_failures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_csv_failures
    ADD CONSTRAINT netpro_csv_failures_pkey PRIMARY KEY (job_id, row_number);


--
-- Name: netpro_csv_jobs netpro_csv_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_csv_jobs
    ADD CONSTRAINT netpro_csv_jobs_pkey PRIMARY KEY (id);


--
-- Name: netpro_csv_jobs netpro_csv_jobs_source_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_csv_jobs
    ADD CONSTRAINT netpro_csv_jobs_source_key_key UNIQUE (source_key);


--
-- Name: netpro_csv_rows netpro_csv_rows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_csv_rows
    ADD CONSTRAINT netpro_csv_rows_pkey PRIMARY KEY (job_id, domain);


--
-- Name: npb_heartbeat npb_heartbeat_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.npb_heartbeat
    ADD CONSTRAINT npb_heartbeat_pkey PRIMARY KEY (heartbeat_id);


--
-- Name: npb_packet npb_packet_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.npb_packet
    ADD CONSTRAINT npb_packet_pkey PRIMARY KEY (packet_id);


--
-- Name: npb npb_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.npb
    ADD CONSTRAINT npb_pkey PRIMARY KEY (id);


--
-- Name: ps_blocked_list ps_blocked_list_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps_blocked_list
    ADD CONSTRAINT ps_blocked_list_pkey PRIMARY KEY (id);


--
-- Name: ps_heartbeat ps_heartbeat_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps_heartbeat
    ADD CONSTRAINT ps_heartbeat_pkey PRIMARY KEY (heartbeat_id);


--
-- Name: ps_packet ps_packet_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps_packet
    ADD CONSTRAINT ps_packet_pkey PRIMARY KEY (packet_id);


--
-- Name: ps ps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps
    ADD CONSTRAINT ps_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: config_data config_data_npbId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.config_data
    ADD CONSTRAINT "config_data_npbId_fkey" FOREIGN KEY ("npbId") REFERENCES public.npb(id);


--
-- Name: config_data config_data_psId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.config_data
    ADD CONSTRAINT "config_data_psId_fkey" FOREIGN KEY ("psId") REFERENCES public.ps(id);


--
-- Name: netpro_bulk_policy_keys netpro_bulk_policy_keys_policy_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_bulk_policy_keys
    ADD CONSTRAINT netpro_bulk_policy_keys_policy_id_fkey FOREIGN KEY (policy_id) REFERENCES public.ps_blocked_list(id) ON DELETE CASCADE;


--
-- Name: netpro_csv_failures netpro_csv_failures_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_csv_failures
    ADD CONSTRAINT netpro_csv_failures_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.netpro_csv_jobs(id) ON DELETE CASCADE;


--
-- Name: netpro_csv_rows netpro_csv_rows_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.netpro_csv_rows
    ADD CONSTRAINT netpro_csv_rows_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.netpro_csv_jobs(id) ON DELETE CASCADE;


--
-- Name: npb_heartbeat npb_heartbeat_npb_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.npb_heartbeat
    ADD CONSTRAINT npb_heartbeat_npb_id_fkey FOREIGN KEY (npb_id) REFERENCES public.npb(id);


--
-- Name: npb_packet npb_packet_npb_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.npb_packet
    ADD CONSTRAINT npb_packet_npb_id_fkey FOREIGN KEY (npb_id) REFERENCES public.npb(id);


--
-- Name: ps_heartbeat ps_heartbeat_ps_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps_heartbeat
    ADD CONSTRAINT ps_heartbeat_ps_id_fkey FOREIGN KEY (ps_id) REFERENCES public.ps(id);


--
-- Name: ps_packet ps_packet_ps_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ps_packet
    ADD CONSTRAINT ps_packet_ps_id_fkey FOREIGN KEY (ps_id) REFERENCES public.ps(id);


--
-- PostgreSQL database dump complete
--


