using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json;
using TopazErp_FrontEnd.Models;
using TopazErp_FrontEnd.Services;

namespace TopazErp_FrontEnd.Controllers
{
    public class ArController : Controller
    {
        private readonly IWebHostEnvironment _env;
        private readonly ITopazErpApi _topazErpApi;
        private readonly IApTopazErpApi _topazApErpApi;
        private readonly IArTopazErpApi _topazArErpApi;
        public ArController(IWebHostEnvironment env, ITopazErpApi topazErpApi, IApTopazErpApi topazApErpApi, IArTopazErpApi topazArErpApi)
        {
            _env = env;
            _topazErpApi = topazErpApi;
            _topazApErpApi = topazApErpApi;
            _topazArErpApi = topazArErpApi;
        }

        public IActionResult DefaultGlNumbers()
        {
            return View();
        }
        
        public IActionResult CompanyProfile()
        {
            return View();
        }

        public IActionResult Currencies()
        {
            return View();
        }

        public IActionResult SystemNumbers()
        {
            return View();
        }

        public IActionResult CustomerGroups()
        {
            return View();
        }

        public IActionResult Departments()
        {
            return View();
        }

        public IActionResult CostCenters()
        {
            return View();
        }
        public IActionResult BanksBranches()
        {
            return View();
        }
        

        public IActionResult Customers()
        {
            return View();
        }

        public IActionResult Nationalities()
        {
            return View();
        }
        
        
        public ActionResult Statuses()
        {
            return View();
        }
        public ActionResult EmailPayments()
        {
            return View();
        }
        public ActionResult EmailQuotations()
        {
            return View();
        }
        // dataentry
        
        public ActionResult Payments()
        {
            return View();
        }
        
        
       
        public ActionResult OpeningBalances()
        {
            return View();
        }
        
        
        public ActionResult Invoices()
        {
            
            return View();
        }
        
          public ActionResult QuotationsReports()
          {
                         return View();
          }
            //import
            public ActionResult ImportCustomers()
            {
                return View();
            }
            public ActionResult ImportBalances()
            {
                return View();
            }

            public async Task<IActionResult> DownloadCustomersUploadSample()
            {
                var wwwRoot = _env.WebRootPath;

                byte[] fileBytes = await System.IO.File.ReadAllBytesAsync(Path.Combine(wwwRoot + "/DataSample/", "Customers.xlsx"));
                return File(fileBytes, "application/ms-excel", "Customers.xlsx");

            }
        
            public async Task<IActionResult> DownloadOpeningBalancesUploadSample() 
            {
                var wwwRoot = _env.WebRootPath;

                byte[] fileBytes = await System.IO.File.ReadAllBytesAsync(Path.Combine(wwwRoot + "/DataSample/", "ArOpeningBalance.xlsx"));
                return File(fileBytes, "application/ms-excel", "ArOpeningBalance.xlsx");

            }
            public ActionResult EmailInvoice()
            {
                return View();
            }
            public ActionResult PaidInvoices()
            {
                return View();
            }
            public ActionResult Aging()
            {
                return View();
            }
            public ActionResult CanceledPayments()
            {
                return View();
            }
            public ActionResult CanceledInvoices()
            {
                return View();
            }
            public ActionResult CustomerReports()
            {
                return View();
            }

            public ActionResult Statements()
            {
                return View();
            }

            public ActionResult InvoiceReports()
            {
                return View();
            }

            public ActionResult BalanceReports()
            {
                return View();
            }

            public ActionResult PaymentReports()
            {
                return View();
            }

        

            public ActionResult AgeingReports()
            {
                return View();
            }

            public ActionResult CreditMemoReports()
            {
                return View();
            }

            public ActionResult CanceledInvoicesReports()
            {
                return View();
            }

            public ActionResult GlTransactions()
            {
                return View();
            }
            public ActionResult PrintInvoice()
            {
                return View();
            }

            public ActionResult AuditLogs()
            {
                return View();
            }

        public IActionResult CreditMemos()
        {
            return View();
        }
        public IActionResult Quotations()
        {
            return View();
        }
        
        //apis
         public async Task<ActionResult> GetOpeningBalances(string query, int pageNo = 1, int pageSize = 1000)
            {
                var result = await _topazArErpApi.GetArOpeningBalances(pageNo, pageSize, query);
                return Json(result);
            }

        
            public async Task<IActionResult> CreateOpeningBalance([FromBody] object input)
            {
                var response = await _topazArErpApi.CreateArOpeningBalance(input);

                return Content(
                    JsonConvert.SerializeObject(response),
                    "application/json");
            }
            
            public async Task<IActionResult> UpdateOpeningBalance([FromBody] object input)
            {
                var result = await _topazArErpApi.UpdateArOpeningBalance(input);
                return Json(result);
            }
        
            public async Task<ActionResult> DeleteOpeningBalance([FromQuery] Guid id)
            {
                await _topazArErpApi.DeleteArOpeningBalance(id);
                return Json(200);
            }
            
            public async Task<IActionResult> PostOpeningBalances([FromBody] List<Guid> balanceIds)
            {
                if (balanceIds == null || balanceIds.Count == 0)
                {
                    return Json(new { success = false, message = "No opening balances were received." });
                }

                var result = await _topazArErpApi.PostArOpeningBalances(balanceIds);
                return Json(result);
            }
            //Invoices
            public async Task<ActionResult> GetInvoices(string query, int pageNo = 1, int pageSize = 1000)
            {
                var result = await _topazArErpApi.GetArInvoices(pageNo, pageSize, query);
                return Json(result);
            }
            public async Task<IActionResult> CreateInvoice([FromBody] object input)
            {
                var response = await _topazArErpApi.CreateArInvoice(input);

                return Content(
                    JsonConvert.SerializeObject(response),
                    "application/json");
            } 
            public async Task<IActionResult> UpdateInvoice([FromBody] object input)
            {
                var result = await _topazArErpApi.UpdateArInvoice(input);
                return Json(result);
            }
            public async Task<IActionResult> PostInvoices([FromBody] List<Guid> invoiceIds)
            {
                if (invoiceIds == null || invoiceIds.Count == 0)
                {
                    return Json(new { success = false, message = "No invoices were received." });
                }

                var result = await _topazArErpApi.PostArInvoices(invoiceIds);
                return Json(result);
            }

            public async Task<IActionResult> CancelInvoices([FromBody] List<Guid> invoiceIds)
            {
                if (invoiceIds == null || invoiceIds.Count == 0)
                {
                    return Json(new { success = false, message = "No invoices were received." });
                }

                var result = await _topazArErpApi.CancelArInvoices(invoiceIds);
                return Json(result);
            }
            public async Task<IActionResult> ApproveInvoices([FromBody] List<Guid> invoiceIds)
            {
                if (invoiceIds == null || invoiceIds.Count == 0)
                {
                    return Json(new { success = false, message = "No invoices were received." });
                }

                var result = await _topazArErpApi.ApproveArInvoices(invoiceIds);
                return Json(result);
            }
            //Payments
            public async Task<ActionResult> GetPayments([FromQuery] string query, [FromQuery] int pageNo = 1, [FromQuery] int pageSize = 1000)
            {
                var result = await _topazArErpApi.GetArPayments(pageNo, pageSize, query);
                return Json(result);
            }
       
            public async Task<IActionResult> CreatePayment([FromBody] object input)
            {
                var result = await _topazArErpApi.CreateArPayment(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }

            
            public async Task<IActionResult> UpdatePayment([FromBody] object input)
            {
                var result = await _topazArErpApi.UpdateArPayment(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }

          
            public async Task<IActionResult> DeletePayment([FromQuery] Guid id)
            {
                var result = await _topazArErpApi.DeleteArPayment(id);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
            
            public async Task<IActionResult> PostPayments([FromBody] List<Guid> paymentIds)
            {
                if (paymentIds == null || paymentIds.Count == 0)
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "No payments were received."
                    });
                }

                var result = await _topazArErpApi.PostArPayments(paymentIds);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }

        
            public async Task<IActionResult> CancelPayments([FromBody] List<Guid> paymentIds)
            {
                if (paymentIds == null || paymentIds.Count == 0)
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "No payments were received."
                    });
                }

                var result = await _topazArErpApi.CancelArPayments(paymentIds);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
            //creditmemo
            public async Task<ActionResult> GetCreditMemos([FromQuery] string query, [FromQuery] int pageNo = 1, [FromQuery] int pageSize = 1000)
            {
                var result = await _topazArErpApi.GetCreditMemos(pageNo, pageSize, query);
                return Json(result);
            }
            
            public async Task<IActionResult> CreateCreditMemo([FromBody] object input)
            {
                var result = await _topazArErpApi.CreateCreditMemo(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
            
            public async Task<IActionResult> UpdateCreditMemo([FromBody] object input)
            {
                var result = await _topazArErpApi.UpdateCreditMemo(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }

            [HttpDelete]
            public async Task<IActionResult> DeleteCreditMemo([FromQuery] Guid id)
            {
                var result = await _topazArErpApi.DeleteCreditMemo(id);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
        
            public async Task<IActionResult> ApplyCreditMemo([FromBody] object input)
            {
                var result = await _topazArErpApi.ApplyCreditMemo(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
            //quotations
            public async Task<ActionResult> GetQuotations([FromQuery] int pageNo = 1, [FromQuery] int pageSize = 1000, [FromQuery] string query = "")
            {
                var result = await _topazArErpApi.GetQuotations(pageNo, pageSize, query);
                return Json(result);
            }
            
            public async Task<IActionResult> CreateQuotation([FromBody] object input)
            {
                var result = await _topazArErpApi.CreateQuotation(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
            
            public async Task<IActionResult> UpdateQuotation([FromBody] object input)
            {
                var result = await _topazArErpApi.UpdateQuotation(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
            
            public async Task<IActionResult> DeleteQuotation([FromQuery] Guid id)
            {
                var result = await _topazArErpApi.DeleteQuotation(id);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
        
            
            public async Task<ActionResult> GetAgingByDate([FromQuery] DateTime startDate, [FromQuery] int agingInterval)
            {
                var result = await _topazArErpApi.GetArAgingByDate(startDate, agingInterval);
                return Json(result);
            }
            public async Task<IActionResult> SendEmail([FromBody] object input)
            {
                var result = await _topazArErpApi.SendArEmail(input);

                return Content(
                    JsonConvert.SerializeObject(result),
                    "application/json");
            }
            
            
            
                public async Task<ActionResult> GetReportHeader([FromQuery] string title)
                {
                    var result = await _topazApErpApi.GetReportHeader(title);
                    return Json(result);
                }
                
                public async Task<ActionResult> GetStatement([FromQuery] Guid customerId)
                {
                    var result = await _topazArErpApi.GetArStatement(customerId);
                    return Json(result);
                }

                public async Task<ActionResult> GetStatementType2([FromQuery] Guid customerId, [FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
                {
                    var result = await _topazArErpApi.GetArStatementType2(customerId, startDate, endDate);
                    return Json(result);
                }

                public async Task<ActionResult> GetStatementType3([FromQuery] Guid customerId, [FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
                {
                    var result = await _topazArErpApi.GetArStatementType3(customerId, startDate, endDate);
                    return Json(result);
                }

                public async Task<ActionResult> GetStatementByOu([FromQuery] Guid customerId, [FromQuery] Guid ouid, [FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
                {
                    var result = await _topazArErpApi.GetArStatementByOu(customerId, ouid, startDate, endDate);
                    return Json(result);
                }

                public async Task<ActionResult> GetStatementByOuType2([FromQuery] Guid customerId, [FromQuery] Guid ouid, [FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
                {
                    var result = await _topazArErpApi.GetArStatementByOuType2(customerId, ouid, startDate, endDate);
                    return Json(result);
                }

                public async Task<ActionResult> GetInvoiceReport([FromQuery] Guid customerId)
                {
                    var result = await _topazArErpApi.GetArInvoiceReport(customerId);
                    return Json(result);
                }

                public async Task<ActionResult> GetAllInvoices()
                {
                    var result = await _topazArErpApi.GetAllArInvoices();
                    return Json(result);
                }

                public async Task<ActionResult> GetCanceledInvoices()
                {
                    var result = await _topazArErpApi.GetArCanceledInvoices();
                    return Json(result);
                }

                public async Task<ActionResult> GetInvoiceByBatch([FromQuery] string batchNumber)
                {
                    var result = await _topazArErpApi.GetArInvoiceByBatch(batchNumber);
                    return Json(result);
                }

                public async Task<ActionResult> GetInvoiceByInvoiceNumber([FromQuery] string invoiceNumber)
                {
                    var result = await _topazArErpApi.GetArInvoiceByInvoiceNumber(invoiceNumber);
                    return Json(result);
                }

                public async Task<ActionResult> GetInvoiceByDate([FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
                {
                    var result = await _topazArErpApi.GetArInvoiceByDate(startDate, endDate);
                    return Json(result);
                }

                public async Task<ActionResult> GetInvoiceByRange([FromQuery] int startNumber, [FromQuery] int endNumber)
                {
                    var result = await _topazArErpApi.GetArInvoiceByRange(startNumber, endNumber);
                    return Json(result);
                }

                public async Task<ActionResult> GetInvoiceReportById([FromQuery] Guid id)
                {
                    var result = await _topazArErpApi.GetArInvoiceReportById(id);
                    return Json(result);
                }

                public async Task<ActionResult> GetInvoiceDetails([FromQuery] Guid id)
                {
                    var result = await _topazArErpApi.GetArInvoiceDetails(id);
                    return Json(result);
                }
                

                public async Task<ActionResult> GetBalancesReport([FromQuery] string status)
                {
                    var result = await _topazArErpApi.GetArBalancesReport(status);
                    return Json(result);
                }

                public async Task<ActionResult> GetBalancesByCustomer([FromQuery] Guid customerId, [FromQuery] string status)
                {
                    var result = await _topazArErpApi.GetArBalancesByCustomer(customerId, status);
                    return Json(result);
                }

                public async Task<ActionResult> GetAllConvertedBalances([FromQuery] string status)
                {
                    var result = await _topazArErpApi.GetAllConvertedArBalances(status);
                    return Json(result);
                }

                public async Task<ActionResult> GetPaymentsReport()
                {
                    var result = await _topazArErpApi.GetArPaymentsReport();
                    return Json(result);
                }

                public async Task<ActionResult> GetArPaymentsByCustomer([FromQuery] Guid customerId)
                {
                    var result = await _topazArErpApi.GetArPaymentsByCustomer(customerId);
                    return Json(result);
                }

                public async Task<ActionResult> GetPaymentsByDate([FromQuery] DateTime startDate, [FromQuery] DateTime endDate)
                {
                    var result = await _topazArErpApi.GetArPaymentsByDate(startDate, endDate);
                    return Json(result);
                }

                // Supports either ?id={guid} or repeated ?ids={guid}&ids={guid} parameters.
                public async Task<ActionResult> GetPaymentReceipts([FromQuery] Guid? id, [FromQuery] List<Guid> ids)
                {
                    var result = id.HasValue ? await _topazArErpApi.GetArPaymentReceipts(id.Value) : await _topazArErpApi.GetArPaymentReceipts(ids ?? new List<Guid>());
                    return Json(result);
                }

                public async Task<ActionResult> GetQuotationsReport()
                {
                    var result = await _topazArErpApi.GetQuotationsReport();
                    return Json(result);
                }
        
                public async Task<ActionResult> GetQuotationDetails([FromQuery] Guid id)
                {
                    var result = await _topazArErpApi.GetArQuotationDetails(id);
                    return Json(result);
                }
                // Matches the ApReports/GetAgeingByDate URL from your API client.
                public async Task<ActionResult> GetAgeingByDate([FromQuery] DateTime startDate, [FromQuery] int agingInterval)
                {
                    var result = await _topazArErpApi.GetArAgingByDate(startDate, agingInterval);
                    return Json(result);
                }

                public async Task<ActionResult> GetAgingSummary([FromQuery] DateTime startDate, [FromQuery] int agingInterval)
                {
                    var result = await _topazArErpApi.GetArAgingSummary(startDate, agingInterval);
                    return Json(result);
                }

                public async Task<ActionResult> GetAgingByCustomer([FromQuery] Guid customerId, [FromQuery] DateTime startDate, [FromQuery] int agingInterval)
                {
                    var result = await _topazArErpApi.GetArAgingByCustomer(customerId, startDate, agingInterval);
                    return Json(result);
                }

                public async Task<ActionResult> GetGlTransaction([FromQuery] DateTime startDate, [FromQuery] DateTime endDate, [FromQuery] bool isMultiCurrency)
                {
                    var result = await _topazArErpApi.GetArGlTransaction(startDate, endDate, isMultiCurrency);
                    return Json(result);
                }
                
                
                //emailing
                 [HttpGet]
        public async Task<ActionResult> GetInvoicesForEmail()
        {
            var result = await _topazArErpApi.GetInvoicesForEmail();
            return Json(result);
        }

        [HttpPost]
        [RequestSizeLimit(50 * 1024 * 1024)]
        public async Task<ActionResult> SendInvoiceEmail([FromForm] SendArInvoiceFormRequest request)
        {
            var rawGuid = !string.IsNullOrWhiteSpace(request.Guid) ? request.Guid : request.Id;
            if (!Guid.TryParse(rawGuid, out var targetGuid) || targetGuid == Guid.Empty)
            {
                return BadRequest(new { success = false, message = $"Invalid GUID: '{rawGuid}'." });
            }

            var apiRequest = new DispatchGeneratedArInvoicesRequestDto
            {
                Guid = targetGuid,
                Emails = request.Emails,
                Subject = request.Subject,
                Body = request.Body,
                IsBodyHtml = request.IsBodyHtml ?? true,
                FileName = request.FileName,

                // Optional fallback SMTP fields (Backend uses CompanyProfile first if configured)
                PrimaryEmailAddress = request.PrimaryEmailAddress,
                EmailPassword = request.EmailPassword,
                MailHostName = request.MailHostName,
                PortNumber = request.PortNumber,
                IsSSLEnabled = request.IsSSLEnabled,
                SenderName = request.SenderName
            };

            if (request.Attachments != null && request.Attachments.Count > 0)
            {
                var attachments = new List<GeneratedArAttachmentDto>(request.Attachments.Count);
                foreach (var att in request.Attachments)
                {
                    if (att.PdfFile == null || att.PdfFile.Length == 0)
                    {
                        return BadRequest(new { success = false, message = $"Attachment '{att.FileName}' is empty." });
                    }
                    using var ms = new MemoryStream((int)att.PdfFile.Length);
                    await att.PdfFile.CopyToAsync(ms);
                    attachments.Add(new GeneratedArAttachmentDto
                    {
                        InvoiceId = att.InvoiceId,
                        FileName = !string.IsNullOrWhiteSpace(att.FileName) ? att.FileName : att.PdfFile.FileName,
                        PdfBase64 = Convert.ToBase64String(ms.ToArray())
                    });
                }
                apiRequest.Attachments = attachments;
            }
            else if (request.PdfFile != null && request.PdfFile.Length > 0)
            {
                using var ms = new MemoryStream((int)request.PdfFile.Length);
                await request.PdfFile.CopyToAsync(ms);
                apiRequest.FileName = !string.IsNullOrWhiteSpace(request.FileName) ? request.FileName : request.PdfFile.FileName;
                apiRequest.PdfBase64 = Convert.ToBase64String(ms.ToArray());
            }
            else
            {
                return BadRequest(new { success = false, message = "At least one non-empty PDF attachment is required." });
            }

            var apiResponse = await _topazArErpApi.DispatchGeneratedInvoices(apiRequest);
            var payload = apiResponse?.Result;

            if (payload == null || (!payload.Success && payload.Code != 200))
            {
                return StatusCode(502, new
                {
                    success = false,
                    message = payload?.Message ?? "Failed to dispatch invoice email(s) via backend API."
                });
            }

            return Json(new
            {
                success = true,
                message = payload.Message,
                guid = payload.Guid,
                customerName = payload.CustomerName,
                sentTo = payload.SentTo,
                smtpSource = payload.SmtpSource
            });
        }
        
        [HttpGet]
        public async Task<ActionResult> GetPaymentsForEmail()
        {
            var result = await _topazArErpApi.GetPaymentsForEmail();
            return Json(result);
        }

        [HttpPost]
        [RequestSizeLimit(50 * 1024 * 1024)]
        public async Task<ActionResult> SendPaymentEmail([FromForm] SendArPaymentFormRequest request)
        {
            var rawGuid = !string.IsNullOrWhiteSpace(request.Guid) ? request.Guid : request.Id;
            if (!Guid.TryParse(rawGuid, out var targetGuid) || targetGuid == Guid.Empty)
            {
                return BadRequest(new { success = false, message = $"Invalid GUID: '{rawGuid}'." });
            }

            var apiRequest = new DispatchGeneratedPaymentsDto
            {
                Guid = targetGuid,
                Emails = request.Emails,
                Subject = request.Subject,
                Body = request.Body,
                IsBodyHtml = request.IsBodyHtml ?? true,
                FileName = request.FileName,

                PrimaryEmailAddress = request.PrimaryEmailAddress,
                EmailPassword = request.EmailPassword,
                MailHostName = request.MailHostName,
                PortNumber = request.PortNumber,
                IsSSLEnabled = request.IsSSLEnabled,
                SenderName = request.SenderName
            };

            if (request.Attachments != null && request.Attachments.Count > 0)
            {
                var attachments = new List<GeneratedArPaymentAttachmentDto>(request.Attachments.Count);

                foreach (var att in request.Attachments)
                {
                    if (att.PdfFile == null || att.PdfFile.Length == 0)
                    {
                        return BadRequest(new
                        {
                            success = false,
                            message = $"Attachment '{att.FileName}' is empty."
                        });
                    }

                    using var ms = new MemoryStream((int)att.PdfFile.Length);
                    await att.PdfFile.CopyToAsync(ms);

                    attachments.Add(new GeneratedArPaymentAttachmentDto
                    {
                        PaymentId = att.PaymentId,
                        FileName = !string.IsNullOrWhiteSpace(att.FileName)
                            ? att.FileName
                            : att.PdfFile.FileName,
                        PdfBase64 = Convert.ToBase64String(ms.ToArray())
                    });
                }

                apiRequest.Attachments = attachments;
            }
            else if (request.PdfFile != null && request.PdfFile.Length > 0)
            {
                using var ms = new MemoryStream((int)request.PdfFile.Length);
                await request.PdfFile.CopyToAsync(ms);

                apiRequest.FileName = !string.IsNullOrWhiteSpace(request.FileName)
                    ? request.FileName
                    : request.PdfFile.FileName;
                apiRequest.PdfBase64 = Convert.ToBase64String(ms.ToArray());
            }
            else
            {
                return BadRequest(new
                {
                    success = false,
                    message = "At least one non-empty PDF attachment is required."
                });
            }

            var apiResponse = await _topazArErpApi.DispatchGeneratedPayments(apiRequest);
            var payload = apiResponse?.Result;

            if (payload == null || (!payload.Success && payload.Code != 200))
            {
                return StatusCode(502, new
                {
                    success = false,
                    message = payload?.Message ?? "Failed to dispatch payment email(s) via backend API."
                });
            }

            return Json(new
            {
                success = true,
                message = payload.Message,
                guid = payload.Guid,
                customerName = payload.CustomerName,
                sentTo = payload.SentTo,
                smtpSource = payload.SmtpSource
            });
        }
        
        [HttpGet]
        public async Task<ActionResult> GetQuotationsForEmail()
        {
            var result = await _topazArErpApi.GetQuotationsForEmail();
            return Json(result);
        }

        [HttpPost]
        [RequestSizeLimit(50 * 1024 * 1024)]
        public async Task<ActionResult> SendQuotationEmail([FromForm] SendArQuotationFormRequest request)
        {
            var rawGuid = !string.IsNullOrWhiteSpace(request.Guid) ? request.Guid : request.Id;
            if (!Guid.TryParse(rawGuid, out var targetGuid) || targetGuid == Guid.Empty)
            {
                return BadRequest(new { success = false, message = $"Invalid GUID: '{rawGuid}'." });
            }

            var apiRequest = new DispatchGeneratedQuotationsDto
            {
                Guid = targetGuid,
                Emails = request.Emails,
                Subject = request.Subject,
                Body = request.Body,
                IsBodyHtml = request.IsBodyHtml ?? true,
                FileName = request.FileName,

                // Optional fallback SMTP fields (backend uses CompanyProfile first)
                PrimaryEmailAddress = request.PrimaryEmailAddress,
                EmailPassword = request.EmailPassword,
                MailHostName = request.MailHostName,
                PortNumber = request.PortNumber,
                IsSSLEnabled = request.IsSSLEnabled,
                SenderName = request.SenderName
            };

            if (request.Attachments != null && request.Attachments.Count > 0)
            {
                var attachments = new List<GeneratedArQuotationAttachmentDto>(request.Attachments.Count);

                foreach (var att in request.Attachments)
                {
                    if (att.PdfFile == null || att.PdfFile.Length == 0)
                    {
                        return BadRequest(new
                        {
                            success = false,
                            message = $"Attachment '{att.FileName}' is empty."
                        });
                    }

                    using var ms = new MemoryStream((int)att.PdfFile.Length);
                    await att.PdfFile.CopyToAsync(ms);

                    attachments.Add(new GeneratedArQuotationAttachmentDto
                    {
                        QuotationId = att.QuotationId,
                        FileName = !string.IsNullOrWhiteSpace(att.FileName)
                            ? att.FileName
                            : att.PdfFile.FileName,
                        PdfBase64 = Convert.ToBase64String(ms.ToArray())
                    });
                }

                apiRequest.Attachments = attachments;
            }
            else if (request.PdfFile != null && request.PdfFile.Length > 0)
            {
                using var ms = new MemoryStream((int)request.PdfFile.Length);
                await request.PdfFile.CopyToAsync(ms);

                apiRequest.FileName = !string.IsNullOrWhiteSpace(request.FileName)
                    ? request.FileName
                    : request.PdfFile.FileName;
                apiRequest.PdfBase64 = Convert.ToBase64String(ms.ToArray());
            }
            else
            {
                return BadRequest(new
                {
                    success = false,
                    message = "At least one non-empty PDF attachment is required."
                });
            }

            var apiResponse = await _topazArErpApi.DispatchGeneratedQuotations(apiRequest);
            var payload = apiResponse?.Result;

            if (payload == null || (!payload.Success && payload.Code != 200))
            {
                return StatusCode(502, new
                {
                    success = false,
                    message = payload?.Message ?? "Failed to dispatch quotation email(s) via backend API."
                });
            }

            return Json(new
            {
                success = true,
                message = payload.Message,
                guid = payload.Guid,
                customerName = payload.CustomerName,
                sentTo = payload.SentTo,
                smtpSource = payload.SmtpSource
            });
        }

        [HttpPost]
        public async Task<ActionResult> TestEmailSmtp([FromBody] TestSmtpRequestDto? request)
        {
            var apiResponse = await _topazArErpApi.TestEmailSmtp(request ?? new TestSmtpRequestDto());
            var payload = apiResponse?.Result;

            if (payload == null || !payload.Success)
            {
                return StatusCode(502, new
                {
                    success = false,
                    message = payload?.Message ?? "SMTP test failed."
                });
            }

            return Json(new
            {
                success = true,
                smtpSource = payload.SmtpSource,
                message = payload.Message
            });
        }
    }
}
