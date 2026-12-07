using TopazErp_FrontEnd.Models;

namespace TopazErp_FrontEnd.Services;

public interface IArTopazErpApi
{
    //AR
    //opening Balance
    Task<ArOpeningBalanceResponse> GetArOpeningBalances(int pageNo, int pageSize, string query);
    Task<BaseApiResponse> CreateArOpeningBalance(object dto);
    Task<BaseApiResponse> UpdateArOpeningBalance(object dto);
    Task<BaseApiResponse> DeleteArOpeningBalance(Guid id);

    Task<BaseApiResponse> PostArOpeningBalances(List<Guid> balanceIds);

    //ArInvoice
    Task<ArInvoiceResponse> GetArInvoices(int pageNo, int pageSize, string query);
    Task<BaseApiResponse> CreateArInvoice(object dto);
    Task<BaseApiResponse> UpdateArInvoice(object dto);
    Task<BaseApiResponse> PostArInvoices(List<Guid> invoiceIds);
    Task<BaseApiResponse> CancelArInvoices(List<Guid> invoiceIds);

    Task<BaseApiResponse> ApproveArInvoices(List<Guid> invoiceIds);

    //ArPayment
    Task<ArPaymentResponse> GetArPayments(int pageNo, int pageSize, string query);
    Task<BaseApiResponse> CreateArPayment(object dto);
    Task<BaseApiResponse> UpdateArPayment(object dto);
    Task<BaseApiResponse> DeleteArPayment(Guid id);
    Task<BaseApiResponse> PostArPayments(List<Guid> paymentIds);
    Task<BaseApiResponse> CancelArPayments(List<Guid> paymentIds);

    //CreditMemo
    Task<CreditMemoResponse> GetCreditMemos(int pageNo, int pageSize, string query);
    Task<BaseApiResponse> CreateCreditMemo(object dto);
    Task<BaseApiResponse> UpdateCreditMemo(object dto);
    Task<BaseApiResponse> DeleteCreditMemo(Guid id);
    Task<BaseApiResponse> ApplyCreditMemo(object dto);

    //Quotations
    Task<QuotationResponse> GetQuotations(int pageNo, int pageSize, string query);
    Task<BaseApiResponse> CreateQuotation(object dto);
    Task<BaseApiResponse> UpdateQuotation(object dto);
    Task<BaseApiResponse> DeleteQuotation(Guid id);

    //Ar reports
    Task<ArAgingResponse> GetArAgingByDate(DateTime startDate, int agingInterval);
    Task<BaseApiResponse> SendArEmail(object dto);
    Task<ArStatementResponse> GetArStatement(Guid customerId);
    Task<ArStatementResponse> GetArStatementType2(Guid customerId, DateTime startDate, DateTime endDate);
    Task<ArStatementResponse> GetArStatementType3(Guid customerId, DateTime startDate, DateTime endDate);
    Task<ArStatementResponse> GetArStatementByOu(Guid customerId, Guid ouid, DateTime startDate, DateTime endDate);
    Task<ArStatementResponse> GetArStatementByOuType2(Guid customerId, Guid ouid, DateTime startDate, DateTime endDate);
    Task<ArInvoiceReportResponse> GetArInvoiceReport(Guid customerId);
    Task<ArInvoiceReportResponse> GetAllArInvoices();
    Task<ArInvoiceReportResponse> GetArCanceledInvoices();
    Task<ArInvoiceReportResponse> GetArInvoiceByBatch(string batchNumber);
    Task<ArInvoiceReportResponse> GetArInvoiceByInvoiceNumber(string invoiceNumber);
    Task<ArInvoiceReportResponse> GetArInvoiceByDate(DateTime startDate, DateTime endDate);
    Task<ArInvoiceReportResponse> GetArInvoiceByRange(int startNumber, int endNumber);
    Task<ArInvoiceReportResponse> GetArInvoiceReportById(Guid id);
    Task<ArInvoicePdfResponse> GetArInvoiceDetails(Guid id);
    Task<ArOpeningBalanceResponse> GetArBalancesReport(string status);
    Task<ArOpeningBalanceResponse> GetArBalancesByCustomer(Guid customerId, string status);
    Task<ArOpeningBalanceResponse> GetAllConvertedArBalances(string status);

    Task<ArPaymentReportResponse> GetArPaymentsReport();
    Task<ArPaymentReportResponse> GetArPaymentsByCustomer(Guid customerId);
    Task<ArPaymentReportResponse> GetArPaymentsByDate(DateTime startDate, DateTime endDate);
    Task<ArPaymentReceiptResponse> GetArPaymentReceipts(Guid id);
    Task<ArPaymentReceiptResponse> GetArPaymentReceipts(List<Guid> ids);

    Task<QuotationResponse> GetQuotationsReport();
    Task<ArQuotationPdfResponse> GetArQuotationDetails(Guid id);
    Task<ArAgingResponse> GetArAgingSummary(DateTime startDate, int agingInterval);
    Task<ArAgingResponse> GetArAgingByCustomer(Guid customerId, DateTime startDate, int agingInterval);
    Task<ArGlTransactionResponse> GetArGlTransaction(DateTime startDate, DateTime endDate, bool isMultiCurrency);

    // ar emailing
    Task<ArInvoicesForEmailApiResponse> GetInvoicesForEmail();
    Task<DispatchGeneratedArInvoicesApiResponse> DispatchGeneratedInvoices(DispatchGeneratedArInvoicesRequestDto input);
    Task<TestSmtpApiResponse> TestEmailSmtp(TestSmtpRequestDto input);

    Task<ArQuotationsForEmailApiResponse> GetQuotationsForEmail();
    Task<DispatchGeneratedArQuotationsApiResponse> DispatchGeneratedQuotations(DispatchGeneratedQuotationsDto input);

    Task<ArPaymentsForEmailApiResponse> GetPaymentsForEmail();
    Task<DispatchGeneratedArPaymentsApiResponse> DispatchGeneratedPayments(DispatchGeneratedPaymentsDto input);
}