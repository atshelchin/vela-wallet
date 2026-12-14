mod app;
mod gas_price;
mod utils;
mod worker;

use crate::{
    utils::{AppError, config::Config},
    worker::{BackgroundWorker, UserOperationExecution},
};
use tokio::net::TcpListener;

fn main() -> Result<(), AppError> {
    let config = Config::from_env()?;
    utils::logging::init(&config.logging)?;
    utils::rpc::set_chain_directory(config.chain_directory.clone());
    utils::rpc::set_rpc_host_policy(config.rpc_host_policy);
    utils::rpc::set_upstream_request_timeout(config.upstream_rpc_timeout);
    tracing::info!(
        chain_directory = config.chain_directory.base_url(),
        rpc_host_policy = ?config.rpc_host_policy,
        upstream_rpc_timeout_ms = config.upstream_rpc_timeout.as_millis(),
        "chain directory configured"
    );
    if let Some(address) = config.settlement_recipient.as_deref() {
        tracing::info!(vault_address = address, "settlement vault initialized");
    }
    let runtime = utils::runtime::build(&config.runtime)?;

    runtime.block_on(run(config))
}

async fn run(config: Config) -> Result<(), AppError> {
    let user_operation_queue = app::UserOperationQueue::connect(&config.iggy).await?;
    let user_operation_status_store = app::UserOperationStatusStore::connect(&config.redis).await?;
    let execution = config.executor.enabled.then(|| {
        UserOperationExecution::new(
            config.iggy.clone(),
            config.executor.clone(),
            user_operation_status_store.clone(),
        )
    });
    let state = app::AppState::with_settlement_recipient(
        worker::JOB_NAMES,
        config.settlement_recipient.clone(),
    )
    .with_billing_terms(config.executor.billing_terms())
    .with_user_operation_queue(user_operation_queue)
    .with_user_operation_status_store(user_operation_status_store)
    .with_ethereum_record(app::EthereumRecordSource {
        trusted_urls: config
            .executor
            .trusted_rpc_urls
            .get(&vela_relay_core::ethereum_record::ETHEREUM_CHAIN_ID)
            .cloned()
            .unwrap_or_default()
            .into(),
        public_fallback: true,
    });
    let app = app::router(&config.http, state.clone());
    let listener = TcpListener::bind(config.listen_addr).await?;
    tracing::info!(listen_addr = %config.listen_addr, "HTTP server listening");

    let worker =
        match BackgroundWorker::start_with_executor(config.worker, state.readiness(), execution)
            .await
        {
            Ok(worker) => worker,
            Err(error) => {
                tracing::error!(?error, "background worker failed to start");
                return Err(error);
            }
        };

    match axum::serve(listener, app)
        .with_graceful_shutdown(utils::shutdown::wait_for_signal())
        .await
    {
        Ok(()) => {
            worker.shutdown().await;
            Ok(())
        }
        Err(error) => {
            worker.shutdown().await;
            Err(error.into())
        }
    }
}
