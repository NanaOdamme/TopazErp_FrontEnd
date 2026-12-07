using Microsoft.AspNetCore.Mvc;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using TopazErp_FrontEnd.Models;
using TopazErp_FrontEnd.Services;

namespace TopazErp_FrontEnd.Controllers;

public class SchoolManagerController: Controller
{
    private readonly IWebHostEnvironment _env;
    private readonly ISmTopazErpApi _smTopazErpApi;

    public SchoolManagerController(IWebHostEnvironment env, ISmTopazErpApi smTopazErpApi)
    {
        _env = env;
        _smTopazErpApi = smTopazErpApi;
    }
    public IActionResult AuditLogs()
    {
        return View();
    }
    public IActionResult AcademicYears()
{
    return View();
}

public IActionResult ActualLevels()
{
    return View();
}

public IActionResult BanksBranches()
{
    return View();
}

public IActionResult BoardingItems()
{
    return View();
}

public IActionResult ClassRooms()
{
    return View();
}


public IActionResult CountriesCities()
{
    return View();
}

public IActionResult Currencies()
{
    return View();
}

public IActionResult DisciplinaryActions()
{
    return View();
}



public IActionResult FeesDescriptions()
{
    return View();
}

public IActionResult Healths()
{
    return View();
}

public IActionResult Hostels()
{
    return View();
}

public IActionResult Languages()
{
    return View();
}

public IActionResult LevelClasses()
{
    return View();
}

public IActionResult Locations()
{
    return View();
}

public IActionResult Nationalities()
{
    return View();
}

public IActionResult EmailMidTermReports()
{
    return View();
}
public IActionResult EmailReports()
{
    return View();
}
public IActionResult Offences()
{
    return View();
}

public IActionResult ParentProfessions()
{
    return View();
}

public IActionResult PaymentMethods()
{
    return View();
}

public IActionResult PerformanceAreas()
{
    return View();
}

public IActionResult PtaPositions()
{
    return View();
}

public IActionResult SchoolGroups()
{
    return View();
}

public IActionResult SchoolProfile()
{
    return View();
}

public IActionResult Streams()
{
    return View();
}

public IActionResult Subjects()
{
    return View();
}

public IActionResult SupplementaryItems()
{
    return View();
}

public IActionResult SystemNumbers()
{
    return View();
}

public IActionResult TerminalSubjects()
{
    return View();
}

public IActionResult Terms()
{
    return View();
}

public IActionResult StudentSetups()
{
    return View();
}
public IActionResult StaffSetups()
{
    return View();
} 
public IActionResult AssignTeacherSubjects()
{
    return View();
} 
public IActionResult AssignClasses()
{
    return View();
} 
public IActionResult AssignSubjects()
{
    return View();
} 
public IActionResult AwardsAndPrizes()
{
    return View();
} 
public IActionResult ClassLevelPercentages()
{
    return View();
} 
public IActionResult DisciplinaryActionEntries()
{
    return View();
} 
public IActionResult TimeTables()
{
    return View();
} 
public IActionResult PtaExecutives()
{
    return View();
} 
public IActionResult ParentSetups()
{
    return View();
} 
public IActionResult SubjectRemarks()
{
    return View();
} 
public IActionResult Excursions()
{
    return View();
} 
public IActionResult EmailBills()
{
    return View();
}
public IActionResult EmailPayments()
{
    return View();
}
public IActionResult SendSms()
{
    return View();
}
public IActionResult YearEndProcedure()
{
    return View();
} 
public IActionResult RegisterClasses()
{
    return View();
} 
public IActionResult MidTermRemarks()
{
    return View();
} 
public IActionResult ImportOpeningBalances()
{
    return View();
} 
public IActionResult ImportStudentEvaluations()
{
    return View();
}
public IActionResult ImportStudents()
{
    return View();
}
public IActionResult ImportParents()
{
    return View();
}
public IActionResult ImportTeacherRemarks()
{
    return View();
}
public IActionResult ImportResults()
{
    return View();
}
public IActionResult StudentEvaluations()
{
    return View();
}
public IActionResult ResultEntryPeriod()
{
    return View();
}
public IActionResult Results()
{
    return View();
}
public IActionResult Bills()
{
    return View();
}
public IActionResult BillFooters()
{
    return View();
}
public IActionResult CreditMemos()
{
    return View();
}
public IActionResult OpeningBalances()
{
    return View();
}
public IActionResult FeesSetups()
{
    return View();
}
public IActionResult GlAccounts()
{
    return View();
}
public IActionResult Payments()
{
    return View();
}
public IActionResult PostToGl()
{
    return View();
}
public IActionResult BehavioralAssessments()
{
    return View();
}
public IActionResult ImportBehavioralAssessments()
{
    return View();
}
public IActionResult Attendance()
{
    return View();
}
public IActionResult PromoteStudents()
{
    return View();
}
public IActionResult PerformanceSkills()
{
    return View();
}
public IActionResult StudentReports()
{
    return View();
}
public IActionResult TimeTableReports()
{
    return View();
}
public IActionResult SubjectsReports()
{
    return View();
}
public IActionResult ExcursionReports()
{
    return View();
}
public IActionResult PtaReports()
{
    return View();
}
public IActionResult PrizeAndAwardsReports()
{
    return View();
}
public IActionResult StaffReports()
{
    return View();
}
public IActionResult ResultsReports()
{
    return View();
}
public IActionResult ContinuousAssessments()
{
    return View();
}
public IActionResult ResultsBySubject()
{
    return View();
}
public IActionResult TerminalReports()
{
    return View();
}
public IActionResult MidTermReports()
{
    return View();
}
public IActionResult Transcript()
{
    return View();
}
public IActionResult GraphReports()
{
    return View();
}
public IActionResult CanceledResults()
{
    return View();
}
public IActionResult CumulativeAverage()
{
    return View();
}
public IActionResult GlTransaction()
{
    return View();
}
public IActionResult Statements()
{
    return View();
}
public IActionResult StudentBalances()
{
    return View();
}
public IActionResult BillsReports()
{
    return View();
}
public IActionResult PaymentReports()
{
    return View();
}
public IActionResult BillsAndPayments()
{
    return View();
}
public IActionResult BillSetupsReports()
{
    return View();
}
public IActionResult CreditMemoReports()
{
    return View();
}
public IActionResult ItemizedFees()
{
    return View();
}
public IActionResult BillSetupReports()
{
    return View();
}
public IActionResult BalanceReports()
{
    return View();
}
public IActionResult CashierDailyReports()
{
    return View();
}
public IActionResult AccountStatusReports()
{
    return View();
}

public IActionResult Houses()
{
    return View();
}

public IActionResult StudentBillReport()
{
    return View();
}
//API
//academic years
public async Task<ActionResult> GetAcademicYears()
{
    var result = await _smTopazErpApi.GetAcademicYears();
    return Json(result);
}

public async Task<IActionResult> CreateAcademicYear([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAcademicYear(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAcademicYear([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAcademicYear(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAcademicYear([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAcademicYear(id);
    return Json(200);
}

public async Task<ActionResult> GetAcademicYearTerms()
{
    var result = await _smTopazErpApi.GetAcademicYearTerms();
    return Json(result);
}

public async Task<IActionResult> CreateAcademicYearTerm([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAcademicYearTerm(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAcademicYearTerm([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAcademicYearTerm(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAcademicYearTerm([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAcademicYearTerm(id);
    return Json(200);
}

public async Task<ActionResult> GetAcademicYearTermDetails()
{
    var result = await _smTopazErpApi.AcademicYearTermDetails();
    return Json(result);
}

public async Task<IActionResult> CreateAcademicYearTermDetail([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAcademicYearTermDetail(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAcademicYearTermDetail([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAcademicYearTermDetail(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAcademicYearTermDetail([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAcademicYearTermDetail(id);
    return Json(200);
}

public async Task<ActionResult> GetCurrentAcademicYear()
{
    var result = await _smTopazErpApi.GetCurrentAcademicYear();
    return Json(result);
}

// Streams
public async Task<ActionResult> GetStreams()
{
    var result = await _smTopazErpApi.GetStreams();
    return Json(result);
}

public async Task<IActionResult> CreateStream([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStream(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStream([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStream(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStream([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStream(id);
    return Json(200);
}

// Classes
public async Task<ActionResult> GetClasses()
{
    var result = await _smTopazErpApi.GetClasses();
    return Json(result);
}

public async Task<IActionResult> CreateClass([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateClass(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateClass([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateClass(input);
    return Json(result);
}

public async Task<ActionResult> DeleteClass([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteClass(id);
    return Json(200);
}

// Levels
public async Task<ActionResult> GetLevels()
{
    var result = await _smTopazErpApi.GetLevels();
    return Json(result);
}

public async Task<IActionResult> CreateLevel([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateLevel(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateLevel([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateLevel(input);
    return Json(result);
}

public async Task<ActionResult> DeleteLevel([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteLevel(id);
    return Json(200);
}

// Level Classes
public async Task<ActionResult> GetLevelClasses()
{
    var result = await _smTopazErpApi.GetLevelClasses();
    return Json(result);
}

public async Task<IActionResult> CreateLevelClass([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateLevelClass(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateLevelClass([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateLevelClass(input);
    return Json(result);
}

public async Task<ActionResult> DeleteLevelClass([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteLevelClass(id);
    return Json(200);
}



// DisciplinaryAction
public async Task<ActionResult> GetDisciplinaryActions()
{
    var result = await _smTopazErpApi.GetDisciplinaryActions();
    return Json(result);
}

public async Task<IActionResult> CreateDisciplinaryAction([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateDisciplinaryAction(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateDisciplinaryAction([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateDisciplinaryAction(input);
    return Json(result);
}

public async Task<ActionResult> DeleteDisciplinaryAction([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteDisciplinaryAction(id);
    return Json(200);
}

public async Task<ActionResult> GetStDisciplinaryActions()
{
    var result = await _smTopazErpApi.GetStDisciplinaryActions();
    return Json(result);
}

public async Task<IActionResult> CreateStDisciplinaryAction([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStDisciplinaryAction(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStDisciplinaryAction([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStDisciplinaryAction(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStDisciplinaryAction([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStDisciplinaryAction(id);
    return Json(200);
}

// Offence
public async Task<ActionResult> GetOffences()
{
    var result = await _smTopazErpApi.GetOffences();
    return Json(result);
}

public async Task<IActionResult> CreateOffence([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateOffence(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateOffence([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateOffence(input);
    return Json(result);
}

public async Task<ActionResult> DeleteOffence([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteOffence(id);
    return Json(200);
}


// PerformanceArea
public async Task<ActionResult> GetPerformanceAreas()
{
    var result = await _smTopazErpApi.GetPerformanceAreas();
    return Json(result);
}

public async Task<IActionResult> CreatePerformanceArea([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePerformanceArea(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePerformanceArea([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePerformanceArea(input);
    return Json(result);
}

public async Task<ActionResult> DeletePerformanceArea([FromQuery] Guid id)
{
    await _smTopazErpApi.DeletePerformanceArea(id);
    return Json(200);
}

public async Task<ActionResult> GetPerformanceSkills()
{
    var result = await _smTopazErpApi.GetPerformanceSkills();
    return Json(result);
}

public async Task<IActionResult> CreatePerformanceSkill([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePerformanceSkill(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePerformanceSkill([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePerformanceSkill(input);
    return Json(result);
}

public async Task<ActionResult> DeletePerformanceSkill([FromQuery] Guid id)
{
    await _smTopazErpApi.DeletePerformanceSkill(id);
    return Json(200);
}

public async Task<ActionResult> GetStPerformanceSkills()
{
    var result = await _smTopazErpApi.GetStPerformanceSkills();
    return Json(result);
}

public async Task<IActionResult> CreateStPerformanceSkill([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStPerformanceSkill(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStPerformanceSkill([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStPerformanceSkill(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStPerformanceSkill([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStPerformanceSkill(id);
    return Json(200);
}

// Assignments
public async Task<ActionResult> GetResults()
{
    var result = await _smTopazErpApi.GetResults();
    return Json(result);
}

public async Task<IActionResult> CreateResult([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateResult(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateResult([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateResult(input);
    return Json(result);
}

public async Task<ActionResult> DeleteResult([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteResult(id);
    return Json(200);
}

public async Task<ActionResult> GetResultPeriods()
{
    var result = await _smTopazErpApi.GetResultPeriods();
    return Json(result);
}

public async Task<IActionResult> CreateResultPeriod([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateResultPeriod(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateResultPeriod([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateResultPeriod(input);
    return Json(result);
}

public async Task<ActionResult> DeleteResultPeriod([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteResultPeriod(id);
    return Json(200);
}

// AssignedSubject
public async Task<ActionResult> GetAssignedSubjects()
{
    var result = await _smTopazErpApi.GetAssignedSubjects();
    return Json(result);
}

public async Task<IActionResult> CreateAssignedSubject([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAssignedSubject(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAssignedSubject([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAssignedSubject(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAssignedSubject([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAssignedSubject(id);
    return Json(200);
}

// AwardAndPrize
public async Task<ActionResult> GetAwardTypes()
{
    var result = await _smTopazErpApi.GetAwardTypes();
    return Json(result);
}

public async Task<IActionResult> CreateAwardType([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAwardType(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAwardType([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAwardType(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAwardType([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAwardType(id);
    return Json(200);
}

public async Task<ActionResult> GetPrizeTypes()
{
    var result = await _smTopazErpApi.GetPrizeTypes();
    return Json(result);
}

public async Task<IActionResult> CreatePrizeType([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePrizeType(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePrizeType([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePrizeType(input);
    return Json(result);
}

public async Task<ActionResult> DeletePrizeType([FromQuery] Guid id)
{
    await _smTopazErpApi.DeletePrizeType(id);
    return Json(200);
}

public async Task<ActionResult> GetPrizeAwards()
{
    var result = await _smTopazErpApi.GetPrizeAwards();
    return Json(result);
}

public async Task<IActionResult> CreatePrizeAward([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePrizeAward(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePrizeAward([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePrizeAward(input);
    return Json(result);
}

public async Task<ActionResult> DeletePrizeAward([FromQuery] Guid id)
{
    await _smTopazErpApi.DeletePrizeAward(id);
    return Json(200);
}

// BehavioralAssessment
public async Task<ActionResult> GetBehavioralAssessments()
{
    var result = await _smTopazErpApi.GetBehavioralAssessments();
    return Json(result);
}

public async Task<IActionResult> CreateBehavioralAssessment([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateBehavioralAssessment(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateBehavioralAssessment([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateBehavioralAssessment(input);
    return Json(result);
}

public async Task<ActionResult> DeleteBehavioralAssessment([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteBehavioralAssessment(id);
    return Json(200);
}

// BillFooter
public async Task<ActionResult> GetBillFooters()
{
    var result = await _smTopazErpApi.GetBillFooters();
    return Json(result);
}

public async Task<IActionResult> CreateBillFooter([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateBillFooter(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateBillFooter([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateBillFooter(input);
    return Json(result);
}

public async Task<ActionResult> DeleteBillFooter([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteBillFooter(id);
    return Json(200);
}

// CategoryPercentage
public async Task<ActionResult> GetCategoryPercentages()
{
    var result = await _smTopazErpApi.GetCategoryPercentages();
    return Json(result);
}

public async Task<IActionResult> CreateCategoryPercentage([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateCategoryPercentage(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateCategoryPercentage([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateCategoryPercentage(input);
    return Json(result);
}

public async Task<ActionResult> DeleteCategoryPercentage([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteCategoryPercentage(id);
    return Json(200);
}

// Certificate
public async Task<ActionResult> GetCertificates()
{
    var result = await _smTopazErpApi.GetCertificates();
    return Json(result);
}

public async Task<IActionResult> CreateCertificate([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateCertificate(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateCertificate([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateCertificate(input);
    return Json(result);
}

public async Task<ActionResult> DeleteCertificate([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteCertificate(id);
    return Json(200);
}

// ChangeStudentStatus
public async Task<IActionResult> CreateStudentStatus([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentStatus(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentStatus([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentStatus(input);
    return Json(result);
}

// Attendance
public async Task<ActionResult> GetAttendances()
{
    var result = await _smTopazErpApi.GetAttendances();
    return Json(result);
}

public async Task<IActionResult> CreateAttendance([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAttendance(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAttendance([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAttendance(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAttendance([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAttendance(id);
    return Json(200);
}

public async Task<ActionResult> GetCumulativeAttendances()
{
    var result = await _smTopazErpApi.GetCumulativeAttendances();
    return Json(result);
}

public async Task<IActionResult> CreateCumulativeAttendance([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateCumulativeAttendance(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateCumulativeAttendance([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateCumulativeAttendance(input);
    return Json(result);
}

public async Task<ActionResult> DeleteCumulativeAttendance([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteCumulativeAttendance(id);
    return Json(200);
}

// ClassLevelPercentage
public async Task<ActionResult> GetClassLevelPercentages()
{
    var result = await _smTopazErpApi.GetClassLevelPercentages();
    return Json(result);
}

public async Task<IActionResult> CreateClassLevelPercentage([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateClassLevelPercentage(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateClassLevelPercentage([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateClassLevelPercentage(input);
    return Json(result);
}

public async Task<ActionResult> DeleteClassLevelPercentage([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteClassLevelPercentage(id);
    return Json(200);
}

// ClassPromotion
public async Task<ActionResult> GetClassPromotions()
{
    var result = await _smTopazErpApi.GetClassPromotions();
    return Json(result);
}

public async Task<IActionResult> CreateClassPromotion([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateClassPromotion(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateClassPromotion([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateClassPromotion(input);
    return Json(result);
}

// ClassRoom
public async Task<ActionResult> GetClassRooms()
{
    var result = await _smTopazErpApi.GetClassRooms();
    return Json(result);
}

public async Task<IActionResult> CreateClassRoom([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateClassRoom(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateClassRoom([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateClassRoom(input);
    return Json(result);
}

public async Task<ActionResult> DeleteClassRoom([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteClassRoom(id);
    return Json(200);
}

// SmCreditMemo
public async Task<ActionResult> GetSchCreditMemos()
{
    var result = await _smTopazErpApi.GetSchCreditMemos();
    return Json(result);
}

public async Task<IActionResult> CreateSchCreditMemo([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSchCreditMemo(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSchCreditMemo([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSchCreditMemo(input);
    return Json(result);
}

public async Task<IActionResult> CancelSchCreditMemo([FromBody] List<Guid> memoIds)
{
    var result = await _smTopazErpApi.CancelSchCreditMemo(memoIds);
    return Json(result);
}


// Excursion
public async Task<ActionResult> GetExcursions()
{
    var result = await _smTopazErpApi.GetExcursions();
    return Json(result);
}

public async Task<IActionResult> CreateExcursion([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateExcursion(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateExcursion([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateExcursion(input);
    return Json(result);
}

public async Task<ActionResult> DeleteExcursion([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteExcursion(id);
    return Json(200);
}

// FeesDescription
public async Task<ActionResult> GetFeesDescriptions()
{
    var result = await _smTopazErpApi.GetFeesDescriptions();
    return Json(result);
}

public async Task<IActionResult> CreateFeesDescription([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateFeesDescription(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateFeesDescription([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateFeesDescription(input);
    return Json(result);
}

public async Task<ActionResult> DeleteFeesDescription([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteFeesDescription(id);
    return Json(200);
}

// FeeSetUp
public async Task<ActionResult> GetFees()
{
    var result = await _smTopazErpApi.GetFees();
    return Json(result);
}

public async Task<IActionResult> CreateFee([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateFee(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateFee([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateFee(input);
    return Json(result);
}

public async Task<ActionResult> DeleteFee([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteFee(id);
    return Json(200);
}

public async Task<ActionResult> GetBoardingItems()
{
    var result = await _smTopazErpApi.GetBoardingItems();
    return Json(result);
}

public async Task<IActionResult> CreateBoardingItem([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateBoardingItem(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateBoardingItem([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateBoardingItem(input);
    return Json(result);
}

public async Task<ActionResult> DeleteBoardingItem([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteBoardingItem(id);
    return Json(200);
}

public async Task<ActionResult> GetBoardingFees()
{
    var result = await _smTopazErpApi.GetBoardingFees();
    return Json(result);
}

public async Task<IActionResult> CreateBoardingFee([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateBoardingFee(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateBoardingFee([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateBoardingFee(input);
    return Json(result);
}

public async Task<ActionResult> DeleteBoardingFee([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteBoardingFee(id);
    return Json(200);
}

// Health
public async Task<ActionResult> GetHealths()
{
    var result = await _smTopazErpApi.GetHealths();
    return Json(result);
}

public async Task<IActionResult> CreateHealth([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateHealth(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateHealth([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateHealth(input);
    return Json(result);
}

public async Task<ActionResult> DeleteHealth([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteHealth(id);
    return Json(200);
}

// Hostel
public async Task<ActionResult> GetHostels()
{
    var result = await _smTopazErpApi.GetHostels();
    return Json(result);
}

public async Task<IActionResult> CreateHostel([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateHostel(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateHostel([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateHostel(input);
    return Json(result);
}

public async Task<ActionResult> DeleteHostel([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteHostel(id);
    return Json(200);
}

// House
public async Task<ActionResult> GetHouses()
{
    var result = await _smTopazErpApi.GetHouses();
    return Json(result);
}

public async Task<IActionResult> CreateHouse([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateHouse(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateHouse([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateHouse(input);
    return Json(result);
}

public async Task<ActionResult> DeleteHouse([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteHouse(id);
    return Json(200);
}

// Location
public async Task<ActionResult> GetLocations()
{
    var result = await _smTopazErpApi.GetLocations();
    return Json(result);
}

public async Task<IActionResult> CreateLocation([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateLocation(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateLocation([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateLocation(input);
    return Json(result);
}

public async Task<ActionResult> DeleteLocation([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteLocation(id);
    return Json(200);
}

// MidTermAssessment
public async Task<ActionResult> GetAssessmentRemarkHeaders()
{
    var result = await _smTopazErpApi.GetAssessmentRemarkHeaders();
    return Json(result);
}

public async Task<IActionResult> CreateAssessmentRemarkHeader([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAssessmentRemarkHeader(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAssessmentRemarkHeader([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAssessmentRemarkHeader(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAssessmentRemarkHeader([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAssessmentRemarkHeader(id);
    return Json(200);
}

public async Task<ActionResult> GetMidTermAssessments()
{
    var result = await _smTopazErpApi.GetMidTermAssessments();
    return Json(result);
}

public async Task<IActionResult> CreateMidTermAssessment([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateMidTermAssessment(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateMidTermAssessment([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateMidTermAssessment(input);
    return Json(result);
}

public async Task<ActionResult> DeleteMidTermAssessment([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteMidTermAssessment(id);
    return Json(200);
}

// SmOpeningBalance
public async Task<ActionResult> GetSmOpeningBalances()
{
    var result = await _smTopazErpApi.GetSmOpeningBalances();
    return Json(result);
}

public async Task<IActionResult> CreateSmOpeningBalance([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSmOpeningBalance(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSmOpeningBalance([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSmOpeningBalance(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSmOpeningBalance([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSmOpeningBalance(id);
    return Json(200);
}

public async Task<IActionResult> PostSmOpeningBalance([FromBody] List<Guid> balanceIds)
{
    if (balanceIds == null || balanceIds.Count == 0)
    {
        return Json(new { success = false, message = "No opening balances were received." });
    }

    var result = await _smTopazErpApi.PostSmOpeningBalance(balanceIds);
    return Json(result);
}

// ParentProfession
public async Task<ActionResult> GetParentProfessions()
{
    var result = await _smTopazErpApi.GetParentProfessions();
    return Json(result);
}

public async Task<IActionResult> CreateParentProfession([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateParentProfession(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateParentProfession([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateParentProfession(input);
    return Json(result);
}

public async Task<ActionResult> DeleteParentProfession([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteParentProfession(id);
    return Json(200);
}

// SmPayment
public async Task<ActionResult> GetSchPayments()
{
    var result = await _smTopazErpApi.GetSchPayments();
    return Json(result);
}

public async Task<IActionResult> CreateSchPayment([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSchPayment(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSchPayment([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSchPayment(input);
    return Json(result);
}

public async Task<IActionResult> ProcessSchPayments([FromBody] List<Guid> paymentIds)
{
    var result = await _smTopazErpApi.ProcessSchPayments(paymentIds);
    return Json(result);
}

public async Task<IActionResult> CancelSchPayments([FromBody] List<Guid> paymentIds)
{
    var result = await _smTopazErpApi.CancelSchPayments(paymentIds);
    return Json(result);
}

// PostToGl
public async Task<IActionResult> PostBills([FromBody] List<Guid> billIds)
{
    var result = await _smTopazErpApi.PostBills(billIds);
    return Json(result);
}

public async Task<IActionResult> PostSchPayments([FromBody] List<Guid> billIds)
{
    var result = await _smTopazErpApi.PostSchPayments(billIds);
    return Json(result);
}

public async Task<IActionResult> PostSchCreditMemos([FromBody] List<Guid> memoIds)
{
    var result = await _smTopazErpApi.PostSchCreditMemos(memoIds);
    return Json(result);
}

// ProcessBill
public async Task<ActionResult> GetBills()
{
    var result = await _smTopazErpApi.GetBills();
    return Json(result);
}

public async Task<ActionResult> GetStudentBills()
{
    var result = await _smTopazErpApi.GetStudentBills();
    return Json(result);
}

public async Task<IActionResult> CreateBill([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateBill(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateBill([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateBill(input);
    return Json(result);
}


public async Task<IActionResult> CancelStudentBills([FromBody] object input)
{
    var result = await _smTopazErpApi.CancelStudentBills(input);
    return Content(JsonConvert.SerializeObject(result), "application/json");
}
/*public async Task<IActionResult> ProcessBills([FromBody] object input)
{
    var result = await _smTopazErpApi.ProcessBills(input);
    return Json(result);
}

public async Task<IActionResult> CancelStudentBills([FromBody] object input)
{
    var result = await _smTopazErpApi.CancelStudentBills(input);
    return Json(result);
}*/



// PtaExecutive
public async Task<ActionResult> GetPtaExecutives()
{
    var result = await _smTopazErpApi.GetPtaExecutives();
    return Json(result);
}

public async Task<IActionResult> CreatePtaExecutive([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePtaExecutive(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePtaExecutive([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePtaExecutive(input);
    return Json(result);
}

public async Task<ActionResult> DeletePtaExecutive([FromQuery] Guid id)
{
    await _smTopazErpApi.DeletePtaExecutive(id);
    return Json(200);
}

// PtaPosition
public async Task<ActionResult> GetPtaPositions()
{
    var result = await _smTopazErpApi.GetPtaPositions();
    return Json(result);
}

public async Task<IActionResult> CreatePtaPosition([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePtaPosition(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePtaPosition([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePtaPosition(input);
    return Json(result);
}

public async Task<ActionResult> DeletePtaPosition([FromQuery] Guid id)
{
    await _smTopazErpApi.DeletePtaPosition(id);
    return Json(200);
}

// RegisterClass
public async Task<ActionResult> GetRegisteredClasses()
{
    var result = await _smTopazErpApi.GetRegisteredClasses();
    return Json(result);
}

public async Task<IActionResult> CreateRegisteredClass([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateRegisteredClass(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateRegisteredClass([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateRegisteredClass(input);
    return Json(result);
}

public async Task<ActionResult> DeleteRegisteredClass([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteRegisteredClass(id);
    return Json(200);
}

// RemarkByTeacher
public async Task<ActionResult> GetRemarksByTeachers()
{
    var result = await _smTopazErpApi.GetRemarksByTeachers();
    return Json(result);
}

public async Task<IActionResult> CreateRemarksByTeacher([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateRemarksByTeacher(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateRemarksByTeacher([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateRemarksByTeacher(input);
    return Json(result);
}

// SchGlAccounts
public async Task<ActionResult> GetSchBillAccounts()
{
    var result = await _smTopazErpApi.GetSchBillAccounts();
    return Json(result);
}

public async Task<IActionResult> CreateSchBillAccount([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSchBillAccount(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSchBillAccount([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSchBillAccount(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSchBillAccount([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSchBillAccount(id);
    return Json(200);
}

public async Task<ActionResult> GetSchPaymentAccounts()
{
    var result = await _smTopazErpApi.GetSchPaymentAccounts();
    return Json(result);
}

public async Task<IActionResult> CreateSchPaymentAccount([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSchPaymentAccount(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSchPaymentAccount([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSchPaymentAccount(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSchPaymentAccount([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSchPaymentAccount(id);
    return Json(200);
}

public async Task<ActionResult> GetSchCreditMemoAccounts()
{
    var result = await _smTopazErpApi.GetSchCreditMemoAccounts();
    return Json(result);
}

public async Task<IActionResult> CreateSchCreditMemoAccount([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSchCreditMemoAccount(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSchCreditMemoAccount([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSchCreditMemoAccount(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSchCreditMemoAccount([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSchCreditMemoAccount(id);
    return Json(200);
}

// SchoolGroup
public async Task<ActionResult> GetSchoolGroups()
{
    var result = await _smTopazErpApi.GetSchoolGroups();
    return Json(result);
}

public async Task<IActionResult> CreateSchoolGroup([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSchoolGroup(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSchoolGroup([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSchoolGroup(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSchoolGroup([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSchoolGroup(id);
    return Json(200);
}

// SchoolProfile
public async Task<ActionResult> GetSchoolProfile()
{
    var result = await _smTopazErpApi.GetSchoolProfile();
    return Json(result);
}

public async Task<IActionResult> CreateSchoolProfile([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSchoolProfile(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSchoolProfile([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSchoolProfile(input);
    return Json(result);
}

// StaffBio
public async Task<ActionResult> GetStaffBios()
{
    var result = await _smTopazErpApi.GetStaffBios();
    return Json(result);
}

public async Task<IActionResult> CreateStaffBio([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStaffBio(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStaffBio([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStaffBio(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStaffBio([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStaffBio(id);
    return Json(200);
}

// StaffDesignation
public async Task<ActionResult> GetStaffDesignations()
{
    var result = await _smTopazErpApi.GetStaffDesignations();
    return Json(result);
}

public async Task<IActionResult> CreateStaffDesignation([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStaffDesignation(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStaffDesignation([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStaffDesignation(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStaffDesignation([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStaffDesignation(id);
    return Json(200);
}

// StaffGrade
public async Task<ActionResult> GetStaffGrades()
{
    var result = await _smTopazErpApi.GetStaffGrades();
    return Json(result);
}

public async Task<IActionResult> CreateStaffGrade([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStaffGrade(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStaffGrade([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStaffGrade(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStaffGrade([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStaffGrade(id);
    return Json(200);
}

// StaffPastEmployment
public async Task<ActionResult> GetStaffPastEmployments()
{
    var result = await _smTopazErpApi.GetStaffPastEmployments();
    return Json(result);
}

public async Task<IActionResult> CreateStaffPastEmployment([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStaffPastEmployment(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStaffPastEmployment([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStaffPastEmployment(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStaffPastEmployment([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStaffPastEmployment(id);
    return Json(200);
}

// StaffPastPosition
public async Task<ActionResult> GetStaffPastPositions()
{
    var result = await _smTopazErpApi.GetStaffPastPositions();
    return Json(result);
}

public async Task<IActionResult> CreateStaffPastPosition([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStaffPastPosition(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStaffPastPosition([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStaffPastPosition(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStaffPastPosition([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStaffPastPosition(id);
    return Json(200);
}

// StaffQualification
public async Task<ActionResult> GetStaffQualifications()
{
    var result = await _smTopazErpApi.GetStaffQualifications();
    return Json(result);
}

public async Task<IActionResult> CreateStaffQualification([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStaffQualification(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStaffQualification([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStaffQualification(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStaffQualification([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStaffQualification(id);
    return Json(200);
}

// StaffRelationship
public async Task<ActionResult> GetStaffRelationships()
{
    var result = await _smTopazErpApi.GetStaffRelationships();
    return Json(result);
}

public async Task<IActionResult> CreateStaffRelationship([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStaffRelationship(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStaffRelationship([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStaffRelationship(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStaffRelationship([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStaffRelationship(id);
    return Json(200);
}

// StContactRelationship
public async Task<ActionResult> GetStContactRelationships()
{
    var result = await _smTopazErpApi.GetStContactRelationships();
    return Json(result);
}

public async Task<IActionResult> CreateStContactRelationship([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStContactRelationship(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStContactRelationship([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStContactRelationship(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStContactRelationship([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStContactRelationship(id);
    return Json(200);
}

// StudentAllergy
public async Task<ActionResult> GetAllergyTypes()
{
    var result = await _smTopazErpApi.GetAllergyTypes();
    return Json(result);
}

public async Task<IActionResult> CreateAllergyType([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateAllergyType(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateAllergyType([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateAllergyType(input);
    return Json(result);
}

public async Task<ActionResult> DeleteAllergyType([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteAllergyType(id);
    return Json(200);
}

public async Task<ActionResult> GetStudentAllergies([FromQuery] Guid studentId)
{
    var result = await _smTopazErpApi.GetStudentAllergies(studentId);
    return Json(result);
}

public async Task<IActionResult> CreateStudentAllergy([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentAllergy(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentAllergy([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentAllergy(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStudentAllergy([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStudentAllergy(id);
    return Json(200);
}

// StudentBio
public async Task<ActionResult> GetStudentBios()
{
    var result = await _smTopazErpApi.GetStudentBios();
    return Json(result);
}

public async Task<IActionResult> CreateStudentBio([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentBio(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentBio([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentBio(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStudentBio([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStudentBio(id);
    return Json(200);
}

// StudentDisability
public async Task<ActionResult> GetDisabilityTypes()
{
    var result = await _smTopazErpApi.GetDisabilityTypes();
    return Json(result);
}

public async Task<IActionResult> CreateDisabilityType([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateDisabilityType(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateDisabilityType([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateDisabilityType(input);
    return Json(result);
}

public async Task<ActionResult> DeleteDisabilityType([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteDisabilityType(id);
    return Json(200);
}

public async Task<ActionResult> GetStudentDisabilities([FromQuery] Guid studentId)
{
    var result = await _smTopazErpApi.GetStudentDisabilities(studentId);
    return Json(result);
}

public async Task<IActionResult> CreateStudentDisability([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentDisability(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentDisability([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentDisability(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStudentDisability([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStudentDisability(id);
    return Json(200);
}

// StudentImmunization
public async Task<ActionResult> GetImmunizationTypes()
{
    var result = await _smTopazErpApi.GetImmunizationTypes();
    return Json(result);
}

public async Task<IActionResult> CreateImmunizationType([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateImmunizationType(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateImmunizationType([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateImmunizationType(input);
    return Json(result);
}

public async Task<ActionResult> DeleteImmunizationType([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteImmunizationType(id);
    return Json(200);
}

public async Task<ActionResult> GetStudentImmunizations([FromQuery] Guid studentId)
{
    var result = await _smTopazErpApi.GetStudentImmunizations(studentId);
    return Json(result);
}

public async Task<IActionResult> CreateStudentImmunization([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentImmunization(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentImmunization([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentImmunization(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStudentImmunization([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStudentImmunization(id);
    return Json(200);
}

// StudentMedical
public async Task<ActionResult> GetStudentMedicals([FromQuery] Guid studentId)
{
    var result = await _smTopazErpApi.GetStudentMedicals(studentId);
    return Json(result);
}

public async Task<IActionResult> CreateStudentMedical([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentMedical(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentMedical([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentMedical(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStudentMedical([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStudentMedical(id);
    return Json(200);
}

// StudentPosition
public async Task<ActionResult> GetPositionTypes()
{
    var result = await _smTopazErpApi.GetPositionTypes();
    return Json(result);
}

public async Task<IActionResult> CreatePositionType([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePositionType(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePositionType([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePositionType(input);
    return Json(result);
}

public async Task<ActionResult> DeletePositionType([FromQuery] Guid id)
{
    await _smTopazErpApi.DeletePositionType(id);
    return Json(200);
}

public async Task<ActionResult> GetPositionsByStudent([FromQuery] Guid studentId)
{
    var result = await _smTopazErpApi.GetStudentPositions(studentId);
    return Json(result);
}

public async Task<IActionResult> CreateStudentPosition([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentPosition(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentPosition([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentPosition(input);
    return Json(result);
}

public async Task<ActionResult> DeleteStudentPosition([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteStudentPosition(id);
    return Json(200);
}

public async Task<ActionResult> GetStudentPositions()
{
    var result = await _smTopazErpApi.GetStudentPositions();
    return Json(result);
}

// StudentPromotion
public async Task<ActionResult> GetStudentPromotions()
{
    var result = await _smTopazErpApi.GetStudentPromotions();
    return Json(result);
}

public async Task<IActionResult> CreateStudentPromotion([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateStudentPromotion(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateStudentPromotion([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateStudentPromotion(input);
    return Json(result);
}

public async Task<ActionResult> GetPreClassStudentPromotions()
{
    var result = await _smTopazErpApi.GetPreClassStudentPromotions();
    return Json(result);
}

public async Task<IActionResult> CreatePreClassStudentPromotion([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatePreClassStudentPromotion(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdatePreClassStudentPromotion([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdatePreClassStudentPromotion(input);
    return Json(result);
}

// SubjectRemark
public async Task<ActionResult> GetSubjectRemarks()
{
    var result = await _smTopazErpApi.GetSubjectRemarks();
    return Json(result);
}

public async Task<IActionResult> CreateSubjectRemark([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSubjectRemark(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSubjectRemark([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSubjectRemark(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSubjectRemark([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSubjectRemark(id);
    return Json(200);
}

// Subject
public async Task<ActionResult> GetSubjects()
{
    var result = await _smTopazErpApi.GetSubjects();
    return Json(result);
}

public async Task<IActionResult> CreateSubject([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSubject(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSubject([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSubject(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSubject([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSubject(id);
    return Json(200);
}

// SupplementaryItem
public async Task<ActionResult> GetSupplementaryItems()
{
    var result = await _smTopazErpApi.GetSupplementaryItems();
    return Json(result);
}

public async Task<IActionResult> CreateSupplementaryItem([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateSupplementaryItem(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateSupplementaryItem([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateSupplementaryItem(input);
    return Json(result);
}

public async Task<ActionResult> DeleteSupplementaryItem([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteSupplementaryItem(id);
    return Json(200);
}

// TeacherClass
public async Task<ActionResult> GetTeacherClasses()
{
    var result = await _smTopazErpApi.GetTeacherClasses();
    return Json(result);
}

public async Task<IActionResult> CreatTeacherClass([FromBody] object input)
{
    var response = await _smTopazErpApi.CreatTeacherClass(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateTeacherClass([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateTeacherClass(input);
    return Json(result);
}

public async Task<ActionResult> DeleteTeacherClass([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteTeacherClass(id);
    return Json(200);
}

// TeacherSubject
public async Task<ActionResult> GetTeacherSubjects()
{
    var result = await _smTopazErpApi.GetTeacherSubjects();
    return Json(result);
}

public async Task<IActionResult> CreateTeacherSubject([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateTeacherSubject(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateTeacherSubject([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateTeacherSubject(input);
    return Json(result);
}

public async Task<ActionResult> DeleteTeacherSubject([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteTeacherSubject(id);
    return Json(200);
}

// TimeTable
public async Task<ActionResult> GetTimeTables()
{
    var result = await _smTopazErpApi.GetTimeTables();
    return Json(result);
}

public async Task<IActionResult> CreateTimeTable([FromBody] object input)
{
    var response = await _smTopazErpApi.CreateTimeTable(input);

    return Content(
        JsonConvert.SerializeObject(response),
        "application/json");
}

public async Task<IActionResult> UpdateTimeTable([FromBody] object input)
{
    var result = await _smTopazErpApi.UpdateTimeTable(input);
    return Json(result);
}

public async Task<ActionResult> DeleteTimeTable([FromQuery] Guid id)
{
    await _smTopazErpApi.DeleteTimeTable(id);
    return Json(200);
}

//reports
 public async Task<ActionResult> GetReportHeader(string title)
    {
        var result = await _smTopazErpApi.GetReportHeader(title);
        return Json(result);
    }

    public async Task<ActionResult> GetCanceledAssignments(Guid academicYearId, Guid termId)
    {
        var result = await _smTopazErpApi.GetCanceledAssignments(academicYearId, termId);
        return Json(result);
    }

    public async Task<ActionResult> GetGlTransaction(DateTime startDate, DateTime endDate, bool isMultiCurrency)
    {
        var result = await _smTopazErpApi.GetGlTransaction(startDate, endDate, isMultiCurrency);
        return Json(result);
    }

    public async Task<ActionResult> StudentStatement(Guid studentId, DateTime startDate, DateTime endDate)
    {
        var result = await _smTopazErpApi.StudentStatement(studentId, startDate, endDate);
        return Json(result);
    }

    public async Task<ActionResult> StudentBalance(Guid studentId, DateTime startDate)
    {
        var result = await _smTopazErpApi.StudentBalance(studentId, startDate);
        return Json(result);
    }

    public async Task<ActionResult> ClassStudentsBalance(Guid classId, DateTime startDate)
    {
        var result = await _smTopazErpApi.ClassStudentsBalance(classId, startDate);
        return Json(result);
    }

    public async Task<ActionResult> GetBillByClass(Guid classId, Guid academicYearId, Guid termId, int billTypeId, Guid feeItemId)
    {
        var result = await _smTopazErpApi.GetBillByClass(classId, academicYearId, termId, billTypeId, feeItemId);
        return Json(result);
    }

    public async Task<ActionResult> GetPaymentReceipts(Guid paymentId, Guid studentId)
    {
        var result = await _smTopazErpApi.GetPaymentReceipts(paymentId, studentId);
        return Json(result);
    }

    public async Task<ActionResult> GetCancelledBills(Guid academicYearId, Guid termId)
    {
        var result = await _smTopazErpApi.GetCancelledBills(academicYearId, termId);
        return Json(result);
    }

    public async Task<ActionResult> BillReconciliation(DateTime startDate, DateTime endDate)
    {
        var result = await _smTopazErpApi.BillReconciliation(startDate, endDate);
        return Json(result);
    }

    public async Task<ActionResult> BillReconciliationSummary(Guid academicYearId, Guid termId)
    {
        var result = await _smTopazErpApi.BillReconciliationSummary(academicYearId, termId);
        return Json(result);
    }

    public async Task<ActionResult> GetPayments(DateTime startDate, DateTime endDate)
    {
        var result = await _smTopazErpApi.GetPayments(startDate, endDate);
        return Json(result);
    }

    public async Task<ActionResult> GetCancelledPayment(Guid academicYearId, Guid termId)
    {
        var result = await _smTopazErpApi.GetCancelledPayment(academicYearId, termId);
        return Json(result);
    }

    public async Task<ActionResult> GetBillsAndPayments(DateTime startDate, DateTime endDate, Guid classId)
    {
        var result = await _smTopazErpApi.GetBillsAndPayments(startDate, endDate, classId);
        return Json(result);
    }

    public async Task<ActionResult> GetCashierDailyPayments(DateTime startDate, DateTime endDate)
    {
        var result = await _smTopazErpApi.GetCashierDailyPayments(startDate, endDate);
        return Json(result);
    }

    public async Task<ActionResult> GetBillItemsPayments(Guid academicYearId, Guid termId, Guid classId, DateTime startDate, DateTime endDate)
    {
        var result = await _smTopazErpApi.GetBillItemsPayments(academicYearId, termId, classId, startDate, endDate);
        return Json(result);
    }

    public async Task<ActionResult> GetStudentBillsReport(Guid academicYearId, Guid termId, Guid classId)
    {
        var result = await _smTopazErpApi.GetStudentBills(academicYearId, termId, classId);
        return Json(result);
    }

    public async Task<ActionResult> GetStudentsOpeningBalanceReport()
    {
        var result = await _smTopazErpApi.GetStudentsOpeningBalanceReport();
        return Json(result);
    }

    public async Task<ActionResult> GetClassOpeningBalances()
    {
        var result = await _smTopazErpApi.GetClassOpeningBalances();
        return Json(result);
    }

    public async Task<ActionResult> GetStudentCreditMemo(DateTime startDate, DateTime endDate)
    {
        var result = await _smTopazErpApi.GetStudentCreditMemo(startDate, endDate);
        return Json(result);
    }

    public async Task<ActionResult> GetFeeSetupItems(Guid academicYearId, Guid termId, Guid classId)
    {
        var result = await _smTopazErpApi.GetFeeSetupItems(academicYearId, termId, classId);
        return Json(result);
    }

    public async Task<ActionResult> GetStudentAccountStatus(Guid classId, DateTime asAtDate)
    {
        var result = await _smTopazErpApi.GetStudentAccountStatus(classId, asAtDate);
        return Json(result);
    }

    //emailing
    private ContentResult EmailResult(JObject result)
    {
        bool success = result.Value<bool?>("success") ?? result.Value<bool?>("Success") ?? false;
        return new ContentResult
        {
            StatusCode = success ? 200 : 502,
            ContentType = "application/json; charset=utf-8",
            Content = result.ToString(Newtonsoft.Json.Formatting.None)
        };
    }
    [HttpGet]
    public async Task<ActionResult> GetSmEmailSettings()
    {
        var result = await _smTopazErpApi.GetSmEmailSettings();
        return EmailResult(result);
    }
    [HttpPost]
    public async Task<ActionResult> TestSmtp()
    {
        var result = await _smTopazErpApi.TestSmtp();
        return EmailResult(result);
    }
    [HttpPost]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<ActionResult> SendTerminalReportEmail([FromForm] SmEmailForm request)
    {
        const long maxPdf = 10 * 1024 * 1024;
        if (request == null || !Guid.TryParse(request.Guid, out var studentId) || studentId == Guid.Empty || request.PdfFile == null || request.PdfFile.Length <= 0 || request.PdfFile.Length > maxPdf)
            return BadRequest(new { success = false, message = "A student ID and a PDF of at most 10 MB are required." });
        using var stream = new MemoryStream();
        await request.PdfFile.CopyToAsync(stream);
        if (stream.Length > maxPdf) return BadRequest(new { success = false, message = "The PDF exceeds 10 MB." });
        var apiRequest = new SmEmailApiRequest { Guid = studentId, Emails = request.Emails, Subject = request.Subject, Body = request.Body, IsBodyHtml = request.IsBodyHtml ?? true, FileName = request.FileName, PdfBase64 = Convert.ToBase64String(stream.ToArray()) };
        var result = await _smTopazErpApi.DispatchTerminalReport(apiRequest);
        return EmailResult(result);
    }
    [HttpPost]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<ActionResult> SendMidTermReportEmail([FromForm] SmEmailForm request)
    {
        const long maxPdf = 10 * 1024 * 1024;
        if (request == null || !Guid.TryParse(request.Guid, out var studentId) || studentId == Guid.Empty || request.PdfFile == null || request.PdfFile.Length <= 0 || request.PdfFile.Length > maxPdf)
            return BadRequest(new { success = false, message = "A student ID and a PDF of at most 10 MB are required." });
        using var stream = new MemoryStream();
        await request.PdfFile.CopyToAsync(stream);
        if (stream.Length > maxPdf) return BadRequest(new { success = false, message = "The PDF exceeds 10 MB." });
        var apiRequest = new SmEmailApiRequest { Guid = studentId, Emails = request.Emails, Subject = request.Subject, Body = request.Body, IsBodyHtml = request.IsBodyHtml ?? true, FileName = request.FileName, PdfBase64 = Convert.ToBase64String(stream.ToArray()) };
        var result = await _smTopazErpApi.DispatchMidTermReport(apiRequest);    
        return EmailResult(result);
    }
    
    [HttpPost]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<ActionResult> SendBillReportEmail([FromForm] SmEmailForm request)
    {
        const long maxPdf = 10 * 1024 * 1024;
        if (request == null || !Guid.TryParse(request.Guid, out var studentId) || studentId == Guid.Empty || request.PdfFile == null || request.PdfFile.Length <= 0 || request.PdfFile.Length > maxPdf)
            return BadRequest(new { success = false, message = "A student ID and a PDF of at most 10 MB are required." });
        using var stream = new MemoryStream();
        await request.PdfFile.CopyToAsync(stream);
        if (stream.Length > maxPdf) return BadRequest(new { success = false, message = "The PDF exceeds 10 MB." });
        var apiRequest = new SmEmailApiRequest { Guid = studentId, Emails = request.Emails, Subject = request.Subject, Body = request.Body, IsBodyHtml = request.IsBodyHtml ?? true, FileName = request.FileName, PdfBase64 = Convert.ToBase64String(stream.ToArray()) };
        var result = await _smTopazErpApi.DispatchBillReport(apiRequest);
        return EmailResult(result);
    }
    
    [HttpPost]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<ActionResult> SendPaymentReportEmail([FromForm] SmEmailForm request)
    {
        const long maxPdf = 10 * 1024 * 1024;
        if (request == null || !Guid.TryParse(request.Guid, out var studentId) || studentId == Guid.Empty || request.PdfFile == null || request.PdfFile.Length <= 0 || request.PdfFile.Length > maxPdf)
            return BadRequest(new { success = false, message = "A student ID and a PDF of at most 10 MB are required." });
        using var stream = new MemoryStream();
        await request.PdfFile.CopyToAsync(stream);
        if (stream.Length > maxPdf) return BadRequest(new { success = false, message = "The PDF exceeds 10 MB." });
        var apiRequest = new SmEmailApiRequest { Guid = studentId, Emails = request.Emails, Subject = request.Subject, Body = request.Body, IsBodyHtml = request.IsBodyHtml ?? true, FileName = request.FileName, PdfBase64 = Convert.ToBase64String(stream.ToArray()) };
        var result = await _smTopazErpApi.DispatchPaymentReport(apiRequest);
        return EmailResult(result);
    }
    
}