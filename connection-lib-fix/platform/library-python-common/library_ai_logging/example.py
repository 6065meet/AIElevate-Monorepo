"""Example usage of library_ai_logging with OpenTelemetry integration."""

from library_ai_logging import setup_logging


# Example without OpenTelemetry
def basic_logging_example():
    """Show basic logging functionality."""
    logger = setup_logging('example-service')
    
    logger.info('Basic log message')
    logger.error('Error occurred', extra={'metadata': {'error_code': 500}})
    logger.debug('Debug information', extra={'userId': 'user123'})

if __name__ == '__main__':
    print('Basic logging example:')
    basic_logging_example()
    
    print('\nNote: For OTEL integration, ensure you have an active span context.')
    print('The library will automatically extract trace_id and span_id when available.')
